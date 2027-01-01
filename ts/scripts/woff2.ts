/**
 * @module Reads the outlines, the widths, and the spacing of a font in WOFF2.
 *
 * The form of the file comes from https://www.w3.org/TR/WOFF2, and the form of
 * its tables from https://learn.microsoft.com/typography/opentype/spec.
 */
import * as fs from 'node:fs'
import * as zlib from 'node:zlib'

export type Point = {
  readonly isOn: boolean
  readonly x: number
  readonly y: number
}

/** Contours of its own, or other glyphs at a place. */
export type Glyph = {
  readonly contours: readonly (readonly Point[])[]
  readonly parts: readonly {
    readonly glyph: number
    readonly x: number
    readonly y: number
  }[]
}

export type Font = {
  /** The width of each glyph. */
  readonly advances: readonly number[]
  /** The glyph of each character. */
  readonly characters: ReadonlyMap<number, number>
  readonly glyphs: readonly Glyph[]
  /** Returns the change of the space between two glyphs. */
  readonly kern: (left: number, right: number) => number
  /** The glyph of equal width for a glyph. */
  readonly tabular: ReadonlyMap<number, number>
  readonly unitsPerEm: number
}

const tags = [
  'cmap',
  'head',
  'hhea',
  'hmtx',
  'maxp',
  'name',
  'OS/2',
  'post',
  'cvt ',
  'fpgm',
  'glyf',
  'loca',
  'prep',
  'CFF ',
  'VORG',
  'EBDT',
  'EBLC',
  'gasp',
  'hdmx',
  'kern',
  'LTSH',
  'PCLT',
  'VDMX',
  'vhea',
  'vmtx',
  'BASE',
  'GDEF',
  'GPOS',
  'GSUB',
]

/** Reads numbers from bytes, one after the other. */
function open(bytes: Uint8Array, start = 0) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let at = start
  const move = (count: number) => {
    at += count
    return at - count
  }
  const u8 = () => view.getUint8(move(1))
  const u16 = () => view.getUint16(move(2))
  return {
    at: () => at,
    i16: () => view.getInt16(move(2)),
    list: (count: number) => Array.from({ length: count }, u16),
    /** A number of 1 to 3 bytes, for small values. */
    short() {
      const code = u8()
      if (code === 253) return u16()
      if (code === 255) return u8() + 253
      return code === 254 ? u8() + 506 : code
    },
    skip: move,
    u16,
    u32: () => view.getUint32(move(4)),
    u8,
    /** A number with seven bits in each byte. */
    wide() {
      let value = 0
      for (let i = 0; i < 5; i++) {
        const code = u8()
        value = value * 128 + (code & 127)
        if (code < 128) break
      }
      return value
    },
  }
}

type Reader = ReturnType<typeof open>

type Table = { readonly bytes: Uint8Array; readonly isPlain: boolean }

function readTables(file: Uint8Array): ReadonlyMap<string, Table> {
  const reader = open(file, 12)
  const count = reader.u16()
  reader.skip(6)
  const size = reader.u32()
  reader.skip(24)
  const entries = Array.from({ length: count }, () => {
    const flags = reader.u8()
    const own = () =>
      String.fromCharCode(reader.u8(), reader.u8(), reader.u8(), reader.u8())
    const tag = (flags & 63) === 63 ? own() : tags[flags & 63]
    if (!tag) throw new Error(`The font has an unknown table: ${flags & 63}.`)
    const length = reader.wide()
    const isPlain = flags >> 6 === (tag === 'glyf' || tag === 'loca' ? 3 : 0)
    return { isPlain, length: isPlain ? length : reader.wide(), tag }
  })
  const data = zlib.brotliDecompressSync(
    file.subarray(reader.at(), reader.at() + size),
  )
  let at = 0
  return new Map(
    entries.map(({ isPlain, length, tag }) => {
      at += length
      return [
        tag,
        { bytes: new Uint8Array(data.subarray(at - length, at)), isPlain },
      ]
    }),
  )
}

/**
 * Reads the step to the next point. Section 5.2 of the standard has the table.
 */
function readStep(flag: number, reader: Reader): readonly [number, number] {
  const code = flag & 127
  const sign = (bit: number, value: number) => (bit & 1 ? value : -value)
  const a = reader.u8()
  if (code < 10) return [0, sign(code, ((code & 14) << 7) + a)]
  if (code < 20) return [sign(code, (((code - 10) & 14) << 7) + a), 0]
  if (code < 84) {
    const rest = code - 20
    const x = 1 + (rest & 48) + (a >> 4)
    return [sign(code, x), sign(code >> 1, 1 + ((rest & 12) << 2) + (a & 15))]
  }
  const b = reader.u8()
  if (code < 120) {
    const rest = code - 84
    const x = 1 + (Math.floor(rest / 12) << 8) + a
    return [sign(code, x), sign(code >> 1, 1 + (((rest % 12) >> 2) << 8) + b)]
  }
  const c = reader.u8()
  if (code < 124)
    return [
      sign(code, (a << 4) + (b >> 4)),
      sign(code >> 1, ((b & 15) << 8) + c),
    ]
  return [sign(code, (a << 8) + b), sign(code >> 1, (c << 8) + reader.u8())]
}

function readParts(reader: Reader): {
  hasCode: boolean
  parts: Glyph['parts']
} {
  const parts: { glyph: number; x: number; y: number }[] = []
  let hasCode = false
  for (let hasMore = true; hasMore;) {
    const flags = reader.u16()
    if ((flags & 2) === 0 || (flags & 0xc8) !== 0)
      throw new Error('A part changes its size.')
    const glyph = reader.u16()
    const byte = () => (reader.u8() << 24) >> 24
    const read = flags & 1 ? reader.i16 : byte
    parts.push({ glyph, x: read(), y: read() })
    hasCode ||= (flags & 256) !== 0
    hasMore = (flags & 32) !== 0
  }
  return { hasCode, parts }
}

function readGlyphs(table: Uint8Array): readonly Glyph[] {
  const head = open(table, 4)
  const count = head.u16()
  head.skip(2)
  const sizes = Array.from({ length: 7 }, head.u32)
  let at = head.at()
  const [contours, points, flags, data, composites] = sizes.map((size) => {
    at += size
    return open(table, at - size)
  }) as [Reader, Reader, Reader, Reader, Reader, Reader, Reader]
  return Array.from({ length: count }, () => {
    const number = contours.i16()
    if (number === 0) return { contours: [], parts: [] }
    if (number < 0) {
      const { hasCode, parts } = readParts(composites)
      if (hasCode) data.short()
      return { contours: [], parts }
    }
    let [x, y] = [0, 0]
    const lengths = Array.from({ length: number }, points.short)
    const lines = lengths.map((length) =>
      Array.from({ length }, () => {
        const flag = flags.u8()
        const step = readStep(flag, data)
        x += step[0]
        y += step[1]
        return { isOn: flag < 128, x, y }
      }),
    )
    data.short()
    return { contours: lines, parts: [] }
  })
}

function readCharacters(table: Uint8Array): ReadonlyMap<number, number> {
  const found = new Map<number, number>()
  const reader = open(table, 2)
  const places = Array.from({ length: reader.u16() }, () => {
    reader.skip(4)
    return reader.u32()
  })
  for (const place of places) {
    const form = open(table, place)
    if (form.u16() !== 4) continue
    form.skip(4)
    const count = form.u16() / 2
    form.skip(6)
    const ends = form.list(count)
    form.skip(2)
    const starts = form.list(count)
    const deltas = form.list(count)
    const base = form.at()
    const offsets = form.list(count)
    ends.forEach((end, i) => {
      for (let code = starts[i]!; code <= end && code < 0xffff; code++) {
        const offset = offsets[i]!
        const read = () =>
          open(table, base + i * 2 + offset + (code - starts[i]!) * 2).u16()
        const glyph = offset === 0 ? code : read()
        if (glyph !== 0) found.set(code, (glyph + deltas[i]!) & 0xffff)
      }
    })
  }
  return found
}

/**
 * Returns the places of the subtables of one kind, for each lookup that a
 * feature uses.
 */
function findLookups(
  table: Uint8Array,
  tag: string,
  kind: number,
): readonly number[][] {
  const head = open(table, 6)
  const [features, lookups] = [head.u16(), head.u16()]
  const list = open(table, features)
  const used = new Set<number>()
  for (let i = list.u16(); i > 0; i--) {
    const name = String.fromCharCode(list.u8(), list.u8(), list.u8(), list.u8())
    const feature = open(table, features + list.u16() + 2)
    if (name === tag)
      for (const lookup of feature.list(feature.u16())) used.add(lookup)
  }
  const extension = tag === 'kern' ? 9 : 7
  return [...used].map((index) => {
    const place = lookups + open(table, lookups + 2 + index * 2).u16()
    const lookup = open(table, place)
    const own = lookup.u16()
    lookup.skip(2)
    return lookup.list(lookup.u16()).flatMap((offset) => {
      const sub = open(table, place + offset + 2)
      if (own !== extension) return own === kind ? [place + offset] : []
      return sub.u16() === kind ? [place + offset + sub.u32()] : []
    })
  })
}

/** Reads a list of glyphs, with the place of each one. */
function readCoverage(
  table: Uint8Array,
  place: number,
): ReadonlyMap<number, number> {
  const reader = open(table, place)
  if (reader.u16() === 1)
    return new Map(reader.list(reader.u16()).map((glyph, i) => [glyph, i]))
  const found = new Map<number, number>()
  for (let i = reader.u16(); i > 0; i--) {
    const [start, end, first] = [reader.u16(), reader.u16(), reader.u16()]
    for (let glyph = start; glyph <= end; glyph++)
      found.set(glyph, first + glyph - start)
  }
  return found
}

/** Reads the class of each glyph. A glyph that is absent has the class 0. */
function readClasses(
  table: Uint8Array,
  place: number,
): ReadonlyMap<number, number> {
  const reader = open(table, place)
  if (reader.u16() === 1) {
    const start = reader.u16()
    return new Map(
      reader.list(reader.u16()).map((value, i) => [start + i, value]),
    )
  }
  const found = new Map<number, number>()
  for (let i = reader.u16(); i > 0; i--) {
    const [start, end, value] = [reader.u16(), reader.u16(), reader.u16()]
    for (let glyph = start; glyph <= end; glyph++) found.set(glyph, value)
  }
  return found
}

type Kern = (left: number, right: number) => number | undefined

function readPairs(table: Uint8Array, place: number): Kern {
  const reader = open(table, place)
  const form = reader.u16()
  const coverage = readCoverage(table, place + reader.u16())
  const [first, second] = [reader.u16(), reader.u16()]
  // Bit 4 is the change of the width, and it comes after the two bits for a
  // move.
  const before = [1, 2].filter((bit) => first & bit).length
  const size = [first, second].map(
    (bits) => bits.toString(2).replaceAll('0', '').length,
  )
  const fields = size[0]! + size[1]!
  const read = (values: readonly number[]) =>
    first & 4 ? ((values[before] ?? 0) << 16) >> 16 : 0
  if (form === 1) {
    const sets = reader.list(reader.u16()).map((offset) => {
      const set = open(table, place + offset)
      return new Map(
        Array.from(
          { length: set.u16() },
          () => [set.u16(), read(set.list(fields))] as const,
        ),
      )
    })
    return (left, right) => sets[coverage.get(left) ?? -1]?.get(right)
  }
  const lefts = readClasses(table, place + reader.u16())
  const rights = readClasses(table, place + reader.u16())
  const [rows, columns] = [reader.u16(), reader.u16()]
  const values = Array.from({ length: rows * columns }, () =>
    read(reader.list(fields)),
  )
  return (left, right) =>
    coverage.has(left)
      ? values[(lefts.get(left) ?? 0) * columns + (rights.get(right) ?? 0)]
      : undefined
}

function readTabular(table: Uint8Array): ReadonlyMap<number, number> {
  const found = new Map<number, number>()
  for (const place of findLookups(table, 'tnum', 1).flat()) {
    const reader = open(table, place)
    const form = reader.u16()
    const coverage = readCoverage(table, place + reader.u16())
    const delta = form === 1 ? reader.i16() : 0
    const others = form === 1 ? [] : reader.list(reader.u16())
    for (const [glyph, i] of coverage)
      found.set(glyph, others[i] ?? glyph + delta)
  }
  return found
}

/** Reads a font file. */
export function read(file: string): Font {
  const tables = readTables(fs.readFileSync(file))
  const table = (tag: string) => {
    const found = tables.get(tag)
    if (!found) throw new Error(`${file} has no table ${tag}.`)
    return found.bytes
  }
  const glyphs = readGlyphs(table('glyf'))
  const known = open(table('hhea'), 34).u16()
  // A short form of the table has the widths alone, after one byte.
  const isPlain = tables.get('hmtx')?.isPlain
  const metrics = open(table('hmtx'), isPlain ? 0 : 1).list(
    isPlain ? known * 2 : known,
  )
  const widths = isPlain ? metrics.filter((_, i) => i % 2 === 0) : metrics
  const places = tables.has('GPOS') ? findLookups(table('GPOS'), 'kern', 2) : []
  const lookups = places.map((list) =>
    list.map((place) => readPairs(table('GPOS'), place)),
  )
  return {
    advances: glyphs.map((_, i) => widths[Math.min(i, known - 1)]!),
    characters: readCharacters(table('cmap')),
    glyphs,
    kern(left, right) {
      let total = 0
      for (const pairs of lookups)
        // The first subtable of a lookup that covers the pair decides.
        for (const pair of pairs) {
          const value = pair(left, right)
          if (value === undefined) continue
          total += value
          break
        }
      return total
    },
    tabular: tables.has('GSUB') ? readTabular(table('GSUB')) : new Map(),
    unitsPerEm: open(table('head'), 18).u16(),
  }
}

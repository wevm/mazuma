// Copies the letters of Inter into the program that draws pictures. Run
// `bun scripts/generate_font.ts`. Add `--check` to fail when the copy is stale.
//
// The file has two weights of each letter. Every weight between them is a mix
// of the two, because the designers of Inter drew the weights with the same
// points.

import * as fs from 'node:fs'
import * as path from 'node:path'
import * as Woff2 from './woff2.js'

const folder = path.join(import.meta.dirname, '..')
const root = path.join(folder, '..')
const target = 'src/image/letters.blood'

const files = path.join(folder, 'node_modules/@fontsource/inter/files')
const sets = ['latin', 'latin-ext', 'greek', 'cyrillic', 'vietnamese', 'extra']

/** The font file of each set in both weights. */
const fonts = sets.map((set) => ({
  bold: Woff2.read(path.join(files, `inter-${set}-700-normal.woff2`)),
  regular: Woff2.read(path.join(files, `inter-${set}-400-normal.woff2`)),
}))

type Pair = (typeof fonts)[number]

/** The letters of Europe and Vietnam, and the signs that a chart can need. */
const ranges = [
  [0x20, 0x7e],
  [0xa0, 0x17f],
  [0x218, 0x21b],
  [0x370, 0x45f],
  [0x490, 0x491],
  [0x1ea0, 0x1ef9],
  [0x2010, 0x2027],
  [0x2030, 0x205e],
  [0x20a0, 0x20bf],
  [0x2113, 0x2126],
  [0x2190, 0x21d4],
  [0x2202, 0x2298],
  [0x25a0, 0x25e6],
  [0x2713, 0x2793],
] as const

/** The first font with each character. */
const owners = new Map<number, Pair>()
for (const pair of fonts)
  for (const code of pair.regular.characters.keys())
    if (
      ranges.some(([first, last]) => code >= first && code <= last) &&
      !owners.has(code)
    )
      owners.set(code, pair)
const codes = [...owners.keys()].sort((a, b) => a - b)

// Text in Blood has these characters without an escape. Each one is a digit of
// a number.
const digits = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i))
  .filter((digit) => !'"$\\'.includes(digit))
  .join('')
const base = digits.length
/** A number below this one has one digit. */
const short = 60
const long = base - short - 1

/** Writes a number that is not negative with 1, 2, or 4 digits. */
function write(value: number): string {
  if (!Number.isInteger(value) || value < 0)
    throw new Error(`${value} is no count.`)
  if (value < short) return digits[value]!
  const rest = value - short
  const low = digits[rest % base]!
  if (rest < long * base) return digits[short + Math.floor(rest / base)]! + low
  return (
    digits[base - 1]! +
    digits[Math.floor(rest / base / base)]! +
    digits[Math.floor(rest / base) % base]! +
    low
  )
}

/** Writes a number with a sign. The lowest bit holds the sign. */
const writeSigned = (value: number) =>
  write(value < 0 ? -value * 2 - 1 : value * 2)

type Place = { readonly x: number; readonly y: number }

/**
 * The outlines in the order of the file. A letter that looks like another one
 * is a part of it.
 */
const outlines: string[] = []
const known = new Map<string, number>()

/**
 * Coordinates have half of the units of the font. A picture shows no
 * difference.
 */
const halve = (value: number) => Math.round(value / 2)

/**
 * Writes the steps from point to point, first the regular ones and then what
 * bold adds.
 */
function writeSteps(regular: readonly Place[], bold: readonly Place[]): string {
  const step = (list: readonly number[]) =>
    list.map((value, i) => value - (list[i - 1] ?? 0))
  return (['x', 'y'] as const)
    .flatMap((axis) => {
      const plain = regular.map((point) => halve(point[axis]))
      const more = bold.map((point, i) => halve(point[axis]) - plain[i]!)
      return [step(plain), step(more)]
    })
    .flatMap((list) => list.map(writeSigned))
    .join('')
}

function writeOutline(regular: Woff2.Glyph, bold: Woff2.Glyph): string {
  const points = regular.contours.flat()
  const others = bold.contours.flat()
  const isEqual = points.every((point, i) => point.isOn === others[i]?.isOn)
  if (!isEqual || points.length !== others.length)
    throw new Error('The weights differ in form.')
  const flags = points.map((point) => (point.isOn ? 1 : 0))
  // One digit has the kind of five points.
  const kinds = Array.from({ length: Math.ceil(flags.length / 5) }, (_, i) =>
    write(
      flags
        .slice(i * 5, i * 5 + 5)
        .reduce<number>((all, flag, k) => all + (flag << k), 0),
    ),
  )
  const lengths = regular.contours.map((contour) => write(contour.length))
  return lengths.join('') + kinds.join('') + writeSteps(points, others)
}

/** Resolves the parts of a glyph down to outlines. */
function flatten(
  font: Woff2.Font,
  glyph: number,
  x = 0,
  y = 0,
): (Place & { glyph: number })[] {
  const found = font.glyphs[glyph]
  if (!found) throw new Error(`The font has no glyph ${glyph}.`)
  if (found.parts.length === 0) return [{ glyph, x, y }]
  return found.parts.flatMap((part) =>
    flatten(font, part.glyph, x + part.x, y + part.y),
  )
}

/** Returns the place of an outline, and adds it when it is new. */
function addOutline(regular: Woff2.Glyph, bold: Woff2.Glyph): number {
  const text = writeOutline(regular, bold)
  const place = known.get(text) ?? outlines.length
  if (place === outlines.length) {
    known.set(text, place)
    outlines.push(write(regular.contours.length) + text)
  }
  return place
}

/** Writes a letter: its width, and its parts. */
function writeGlyph(pair: Pair, glyph: number): string {
  const { bold, regular } = pair
  const width = regular.advances[glyph]!
  const parts = flatten(regular, glyph)
  const others = flatten(bold, glyph)
  if (parts.length !== others.length)
    throw new Error('The weights differ in form.')
  const drawn = parts
    .map((part, i) => ({ other: others[i]!, part }))
    .filter(({ part }) => regular.glyphs[part.glyph]!.contours.length > 0)
  const list = drawn.map(({ other, part }) => {
    const place = addOutline(
      regular.glyphs[part.glyph]!,
      bold.glyphs[other.glyph]!,
    )
    return write(place) + writeSteps([part], [other])
  })
  const more = writeSigned(bold.advances[glyph]! - width)
  return write(width) + more + write(list.length) + list.join('')
}

const findGlyph = (pair: Pair, code: number) =>
  pair.regular.characters.get(code)!
const letters = codes.map((code) =>
  writeGlyph(owners.get(code)!, findGlyph(owners.get(code)!, code)),
)

/**
 * The letters of equal width, after all others: the place of the letter that
 * each one replaces.
 */
const tabular = codes.flatMap((code, i) => {
  const pair = owners.get(code)!
  const other = pair.regular.tabular.get(findGlyph(pair, code))
  if (other === undefined) return []
  letters.push(writeGlyph(pair, other))
  return [i]
})

/**
 * Returns what two weights add between two letters. Letters of two files stay
 * as they are.
 */
function findKern(left: number, right: number): readonly [number, number] {
  for (const pair of fonts) {
    const [a, b] = [
      pair.regular.characters.get(left),
      pair.regular.characters.get(right),
    ]
    if (a === undefined || b === undefined) continue
    const value = [pair.regular.kern(a, b), pair.bold.kern(a, b)] as const
    if (value[0] !== 0 || value[1] !== 0) return value
  }
  return [0, 0]
}

/** Gives letters with the same values one class. The class 0 has no values. */
function classify(rows: readonly string[]): readonly number[] {
  const classes = new Map([[codes.map(() => '0,0').join(' '), 0]])
  return rows.map((row) => {
    if (!classes.has(row)) classes.set(row, classes.size)
    return classes.get(row)!
  })
}

const pairs = codes.map((left) =>
  codes.map((right) => findKern(left, right).join()),
)
const lefts = classify(pairs.map((row) => row.join(' ')))
const rights = classify(
  codes.map((_, i) => pairs.map((row) => row[i]!).join(' ')),
)

/** The values that pairs share. The most frequent one comes first. */
const counts = Map.groupBy(pairs.flat(), (value) => value)
counts.delete('0,0')
const values = [...counts.keys()].sort(
  (a, b) => counts.get(b)!.length - counts.get(a)!.length,
)

/**
 * For each class on the left: the count, and then the step to each class with
 * its value.
 */
const spaces = Array.from({ length: Math.max(...lefts) }, (_, i) => {
  const row = pairs[lefts.indexOf(i + 1)]!
  const cells = Array.from(
    { length: Math.max(...rights) },
    (_, k) => row[rights.indexOf(k + 1)]!,
  )
  const used = cells.flatMap((value, k) =>
    value === '0,0' ? [] : [{ k, value }],
  )
  const steps = used.map(({ k, value }, at) => {
    return write(k - (used[at - 1]?.k ?? -1) - 1) + write(values.indexOf(value))
  })
  return write(used.length) + steps.join('')
})

/** Joins parts, and returns where each one starts. */
function join(parts: readonly string[]): readonly number[] {
  let at = text.length
  text += parts.join('')
  return parts.map((part) => {
    at += part.length
    return at - part.length
  })
}

let text = ''
const letterPlaces = join(letters)
const outlinePlaces = join(outlines)
const spacePlaces = join(spaces)

/** Breaks a list into lines of 100 columns. */
function wrap(items: readonly (number | string)[]): string {
  const lines = ['   ']
  for (const item of items) {
    const next = ` ${item},`
    if (lines.at(-1)!.length + next.length > 100) lines.push('   ')
    lines[lines.length - 1] += next
  }
  return lines.join('\n')
}

const rowSize = 92
const rows = text.match(new RegExp(`.{1,${rowSize}}`, 'g')) ?? []
const list = (
  name: string,
  type: string,
  items: readonly (number | string)[],
) => `pub const ${name}: [${type}; ${items.length}] = [\n${wrap(items)}\n]`

const output = `/// Generated by \`ts/scripts/generate_font.ts\` from Inter 4.001. Do not edit.
///
/// Copyright 2020 The Inter Project Authors, https://github.com/rsms/inter. The letters are under
/// the SIL Open Font License 1.1. The file \`src/image/INTER-LICENSE\` holds its text.
namespace sanguine.image.letters

/// Each character, in the order of the letters.
${list('CHARACTERS', 'u16', codes)}

/// The letters that have another form for columns of numbers. Their other forms come after the last
/// character, in the same order.
${list('TABULAR', 'u16', tabular)}

/// Where each letter starts in \`TEXT\`: its width, and its outlines with their places.
${list('LETTERS', 'u16', letterPlaces)}

/// Where each outline starts in \`TEXT\`.
${list('OUTLINES', 'u32', outlinePlaces)}

/// The class of each letter on the left side of a pair. The class 0 has no values.
${list('LEFTS', 'u8', lefts)}

/// The class of each letter on the right side of a pair.
${list('RIGHTS', 'u8', rights)}

/// Where the values of each class on the left start in \`TEXT\`.
${list('SPACES', 'u32', spacePlaces)}

/// What a pair adds to its space in regular and in bold.
${list(
  'VALUES',
  '(i16, i16)',
  values.map((value) => `(${value.replace(',', ', ')})`),
)}

/// The length of a row of \`TEXT\`.
pub const ROW: u64 = ${rowSize}

/// Numbers in the base ${base}.
pub const TEXT: [str; ${rows.length}] = [
${rows.map((row) => `    "${row}",`).join('\n')}
]
`

const file = path.join(root, target)
if (!process.argv.includes('--check')) fs.writeFileSync(file, output)
else if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== output) {
  console.error(`${target} is stale. Run \`bun scripts/generate_font.ts\`.`)
  process.exitCode = 1
}

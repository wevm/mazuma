/** @module What the round marks of chart files share. */
import type { Mark, Part } from '../chart.js'
import type { Row, Theme } from '../internal/types.js'
import { number } from '../number.js'
import { wordsOf } from './labels.js'
import { fillOf, lookOf } from './paints.js'
import * as Reader from './reader.js'

/** What a round mark of a file needs beside its own keys. */
export type Context = {
  /** The data of the mark, or of the chart. A tree and a flow can hold an object. */
  readonly data: unknown
  /** What a mark does for a reader. */
  readonly parts: Part[]
  readonly theme: Theme
}

/** One kind of round mark. */
export type Kind = {
  /** The keys of the mark, beside the ones of every round mark. */
  readonly keys: string
  readonly read: (own: Reader.Reader, context: Context) => Mark
}

/** Refuses a gradient over the values of an axis. Only a straight axis has places for them. */
export function refuseValues({ place, value }: Reader.Reader) {
  const { gradient } = (value['fill'] ?? {}) as { readonly gradient?: { readonly space?: unknown } }
  if (gradient?.space === 'data')
    throw new Reader.FileError(
      `${place('fill')}.gradient.space`, 'a gradient over the data needs straight axes',
    )
}

/** Returns the options that every round mark takes. */
export function commonOf(own: Reader.Reader, { theme }: Context) {
  refuseValues(own)
  const format = Reader.text(own, 'format')
  return {
    fill: fillOf(own, theme),
    format: format === undefined ? undefined : number(format),
    look: lookOf(own, theme),
    name: Reader.text(own, 'name'),
  }
}

/** Returns the rows of a mark, and the field with their names. A part has no number below zero. */
export function rowsOf(own: Reader.Reader, { data }: Context, fields: readonly string[]) {
  const { fill, names, value } = own.value
  if (!Array.isArray(data)) throw new Reader.FileError('data', 'expected a list of objects')
  const rows = data as readonly Row[]
  const keys = new Set(rows.flatMap((row) => Object.keys(row)))
  for (const key of ['value', ...fields]) {
    const field = Reader.text(own, key)
    if (field === undefined && key !== 'value') continue
    if (field === undefined || !keys.has(field))
      throw new Reader.FileError(own.place(key), 'expected the name of a field')
    const at = rows.findIndex((row) => !(Number(row[field] ?? 0) >= 0))
    if (at >= 0)
      throw new Reader.FileError(
        own.place(key), `column '${field}' holds parts, and row ${at + 1} is no number from 0 on`,
      )
  }
  const isText = (key: string) => {
    const cells = rows.map((row) => row[key]).filter((cell) => cell != null)
    return cells.length > 0 && cells.every((cell) => typeof cell !== 'number')
  }
  const first = [...keys].find((key) => key !== value && isText(key))
  return {
    data: own.value['data'] === undefined ? undefined : rows,
    names: (names ?? (typeof fill === 'string' ? fill : first)) as string | undefined,
    value: value as string,
  }
}

/** Reads the part of a circle that a mark fills. */
export function circleOf(own: Reader.Reader) {
  const [start, end] = ['start', 'end'].map((key) => Reader.number(own, key, -720, 720))
  const sweep = Math.abs((end ?? (start ?? 90) - 360) - (start ?? 90))
  // The difference of two angles can pass one of the ends by the last bit.
  if (sweep > 360 + 1e-9 || sweep < 1 - 1e-9)
    throw new Reader.FileError(own.place('end'), 'a circle has 1 to 360 degrees')
  const inner = Reader.number(own, 'inner', 0, 2)
  const outer =
    typeof own.value['outer'] === 'number' ? Reader.number(own, 'outer', 0.01, 2) : undefined
  if ((inner ?? 0) >= (outer ?? 2.01))
    throw new Reader.FileError(own.place('inner'), 'the inner radius is smaller than the outer one')
  return {
    center: own.value['center'] === undefined ? undefined : Reader.pair(own, 'center', -1, 2),
    end,
    inner,
    outer,
    start,
  }
}

const places = [
  'bottom', 'center', 'end', 'inside', 'inside_bottom', 'inside_bottom_left', 'inside_bottom_right',
  'inside_end', 'inside_left', 'inside_right', 'inside_start', 'inside_top', 'inside_top_left',
  'inside_top_right', 'left', 'outside', 'right', 'top',
] as const

/** Reads the words of a round mark, or nothing for a mark without them. */
export function labelOf(own: Reader.Reader) {
  const { label } = own.value
  if (label === false) return undefined
  if (label === undefined || label === true) return {}
  if (typeof label === 'string') return { text: wordsOf(own, 'label') }
  const inside = Reader.open(label, own.place('label'), 'anchor dx dy offset position text')
  const isSpot = Array.isArray(inside.value['position'])
  const [dx, dy, offset] = ['dx', 'dy', 'offset'].map((key) =>
    Reader.number(inside, key, -4096, 4096),
  )
  return {
    dx,
    dy,
    offset,
    position: isSpot ? undefined : Reader.name(inside, 'position', places),
    spot: isSpot
      ? {
          anchor: Reader.name(inside, 'anchor', ['end', 'middle', 'start']),
          at: Reader.pair(inside, 'position', -4096, 4096),
        }
      : undefined,
    text: wordsOf(inside, 'text'),
  }
}

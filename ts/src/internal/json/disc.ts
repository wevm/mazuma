/** @module What the round marks of chart files share. */
import type * as Chart from '../../Chart.js'
import type * as Mark from '../../Mark.js'
import type * as Theme from '../../Theme.js'
import type { Circle } from '../circle.js'
import { text } from '../numbers.js'
import type * as Round from '../round.js'
import { formatOf, pixels, wordsOf } from './labels.js'
import { fillOf, lookOf } from './paints.js'
import * as Reader from './reader.js'
import * as Rows from './rows.js'

/** What a round mark of a file needs beside its own keys. */
export type Context = {
  /** Returns the data of the mark, or of the chart, with its place. */
  readonly data: (own: Reader.Reader) => readonly [data: unknown, path: string]
  /** Returns the rows of the mark, or of the chart. */
  readonly rows: (own: Reader.Reader) => readonly Chart.Row[]
  /** What a mark does for a reader. */
  readonly parts: Chart.Part[]
  /** The look of the chart. */
  readonly theme: Theme.Theme
}

/** One kind of round mark. */
export type Kind = {
  /** The keys of the mark, beside the ones of every round mark. */
  readonly keys: string
  /** Makes the mark from its keys. */
  readonly read: (own: Reader.Reader, context: Context) => Mark.Mark
}

/** What a label of a round mark says, and where it lies. */
export type Label = {
  /** Pixels to the right. */
  readonly dx?: number | undefined
  /** Pixels down. */
  readonly dy?: number | undefined
  /** The distance from the part in pixels. */
  readonly offset?: number | undefined
  /** The side of the part, such as `outside`. */
  readonly position?: (typeof places)[number] | undefined
  /** A place in pixels from the corner of a stage. */
  readonly spot?:
    | {
        readonly anchor: 'end' | 'middle' | 'start' | undefined
        readonly at: readonly [x: number, y: number]
      }
    | undefined
  /** Writes the words of a template. */
  readonly text?: ReturnType<typeof wordsOf>
}

/**
 * Refuses a gradient over the values of an axis. Only a straight axis has
 * places for them.
 */
export function refuseValues(reader: Reader.Reader): void {
  const { place, value } = reader
  const { gradient } = (value['fill'] ?? {}) as {
    readonly gradient?: { readonly space?: unknown } | undefined
  }
  if (gradient?.space === 'data')
    throw new Reader.FileError({
      path: `${place('fill')}.gradient.space`,
      reason: 'a gradient over the data needs straight axes',
    })
}

/** Refuses a range. An angle has no part to enlarge. */
export function refuseZoom(reader: Reader.Reader): void {
  const {
    value: { zoom },
  } = reader
  if (zoom !== undefined)
    throw new Reader.FileError({
      path: 'zoom',
      reason: 'a chart without straight axes has no zoom',
    })
}

/** Returns the options that every round mark takes. */
export function commonOf(own: Reader.Reader, context: Context): Round.Options {
  const { theme } = context
  refuseValues(own)
  return {
    fill: fillOf(own, theme),
    format: formatOf(own),
    look: lookOf(own, theme),
    name: Reader.text(own, 'name'),
  }
}

/**
 * Returns the rows of a mark, and the field with their names. `parts` are the
 * keys with a size for each row, and a part of a whole is never below zero.
 */
export function rowsOf(
  own: Reader.Reader,
  context: Context,
  parts: readonly string[],
): Pick<Round.Rows, 'data' | 'names' | 'value'> {
  const { fill, names } = own.value
  const value = Reader.text(own, 'value')
  if (value === undefined)
    throw new Reader.FileError({
      path: own.place('value'),
      reason: 'expected the name of a field',
    })
  const rows = context.rows(own)
  Rows.find(rows, value, own.place('value'))
  for (const key of ['names', 'fill'])
    if (!`${own.value[key]}`.startsWith('#'))
      Rows.find(rows, own.value[key], own.place(key))
  for (const key of parts) Rows.find(rows, Reader.text(own, key), own.path)
  for (const key of ['value', ...parts]) {
    const field = own.value[key]
    if (typeof field !== 'string') continue
    Rows.checkCells(rows, field, own.place(key))
    const at = rows.findIndex((row) => Number(row[field]) < 0)
    if (at >= 0)
      throw new Reader.FileError({
        path: own.place(key),
        reason: `column '${field}' holds parts, and row ${at + 1} is below zero`,
      })
  }
  const keys = new Set(rows.flatMap((row) => Object.keys(row)))
  const first = [...keys].find((key) => key !== value && Rows.isText(rows, key))
  return {
    data: own.value['data'] === undefined ? undefined : rows,
    names: (names ?? (typeof fill === 'string' ? fill : first)) as
      | string
      | undefined,
    value,
  }
}

/** Reads the part of a circle that a mark fills. */
export function circleOf(own: Reader.Reader): Circle {
  const [start, end] = ['start', 'end'].map((key) =>
    Reader.number(own, key, -720, 720),
  )
  const sweep = Math.abs((end ?? (start ?? 90) - 360) - (start ?? 90))
  // The difference of two angles can pass one of the ends by the last bit.
  if (sweep > 360 + 1e-9 || sweep < 1 - 1e-9)
    throw new Reader.FileError({
      path: own.place('end'),
      reason: 'a circle has 1 to 360 degrees between start and end',
    })
  const inner = Reader.number(own, 'inner', 0, 2)
  const outer =
    typeof own.value['outer'] === 'number'
      ? Reader.number(own, 'outer', 0.01, 2)
      : undefined
  if ((inner ?? 0) >= (outer ?? 2.01))
    throw new Reader.FileError({
      path: own.place('inner'),
      reason: 'the inner radius is smaller than the outer one',
    })
  return {
    center: Reader.pair(
      own,
      'center',
      -1,
      2,
      'expected two shares of the plot, such as [0.5, 1]',
    ),
    end,
    inner,
    outer,
    start,
  }
}

/**
 * Refuses a hole as large as its circle. The rim is the whole radius without a
 * number.
 */
export function checkRim(reader: Reader.Reader, circle: Circle): void {
  const { place } = reader
  const { inner = 0, outer = 1 } = circle
  if (inner >= outer)
    throw new Reader.FileError({
      path: place('inner'),
      reason: 'the inner radius is smaller than the outer one',
    })
}

const places = [
  'bottom',
  'center',
  'end',
  'inside',
  'inside_bottom',
  'inside_bottom_left',
  'inside_bottom_right',
  'inside_end',
  'inside_left',
  'inside_right',
  'inside_start',
  'inside_top',
  'inside_top_left',
  'inside_top_right',
  'left',
  'outside',
  'right',
  'top',
] as const

/**
 * Reads the words of a round mark, or nothing for a mark without them. A tree
 * and a flow have no `rows` for a template. `hasSpots` permits a place in
 * pixels.
 */
export function labelOf(
  own: Reader.Reader,
  rows: readonly Chart.Row[] = [],
  hasSpots = false,
): Label | undefined {
  const { label } = own.value
  if (label === false) return undefined
  if (label === undefined || label === true) return {}
  if (typeof label === 'string') return { text: wordsOf(own, 'label', rows) }
  const inside = Reader.open(
    label,
    own.place('label'),
    'anchor dx dy offset position text',
  )
  const isSpot = Array.isArray(inside.value['position'])
  const anchor = Reader.name(inside, 'anchor', ['end', 'middle', 'start'])
  if (anchor && !isSpot)
    throw new Reader.FileError({
      path: inside.place('anchor'),
      reason: 'an anchor needs a position in pixels',
    })
  const at = isSpot
    ? Reader.pair(inside, 'position', -4096, 4096, pixels)
    : undefined
  if (at && !hasSpots)
    throw new Reader.FileError({
      path: inside.place('position'),
      reason: 'only a funnel takes a place in pixels',
    })
  const near = 'expected a place such as outside, inside, or center'
  const [dx, dy, offset] = ['dx', 'dy', 'offset'].map((key) =>
    Reader.number(inside, key, -4096, 4096),
  )
  return {
    dx,
    dy,
    offset,
    position: at ? undefined : Reader.name(inside, 'position', places, near),
    spot: at && { anchor, at },
    text: wordsOf(inside, 'text', rows, inside.path),
  }
}

/** Returns the text of a field, or an empty one without it. */
export function wordOf(cells: object, key: string, path: string): string {
  const word = (cells as Reader.Json)[key] ?? ''
  const place = `${path}.${key}`
  if (typeof word === 'string') Reader.checkLength(place, word)
  else if (typeof word !== 'number')
    throw new Reader.FileError({ path: place, reason: 'expected text' })
  else if (!(Math.abs(word) <= 1e100))
    throw new Reader.FileError({
      path: place,
      reason: 'the number is too large',
    })
  return text(word)
}

/** Checks the size of a part. A part of a whole is never below zero. */
export function amountOf(cells: object, key: string, path: string): void {
  const size = (cells as Reader.Json)[key] ?? 0
  const place = `${path}.${key}`
  if (typeof size !== 'number')
    throw new Reader.FileError({ path: place, reason: 'expected a number' })
  if (!(size >= 0 && size <= 1e100))
    throw new Reader.FileError({
      path: place,
      reason: 'expected a number of 0 or more',
    })
}

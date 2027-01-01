/** @module The keys that every mark of a chart file has. */
import type * as Chart from '../../Chart.js'
import type { Options } from '../entries.js'
import * as Field from '../../Field.js'
import * as Scale from '../../Scale.js'
import { formatOf } from './labels.js'
import { fillOf, lookOf } from './paints.js'
import * as Reader from './reader.js'
import type { Channel, Context, Found, Kind } from './registry.js'
import * as Rows from './rows.js'
import * as Stacks from './stacks.js'

/** Keys that every mark accepts. */
export const common =
  'along axis data fill format layer name offset type x x1 x2 y y1 y2'

/** Keys that every mark with a shape accepts. */
export const shaped = `${common} dash ends fill_opacity opacity stroke stroke_width`

/**
 * Opens a mark, and finds its axes and its direction. `typeOf` returns a scale
 * that the file fixes.
 */
export function open(
  data: () => readonly Chart.Row[],
  mark: unknown,
  path: string,
  kinds: Readonly<Record<string, Kind>>,
  typeOf: (axis: string) => Scale.Scale | undefined,
): Found {
  const type = Reader.kindOf(mark)
  const kind = Object.hasOwn(kinds, type) ? kinds[type] : undefined
  if (!kind) {
    const names = Object.keys(kinds)
      .sort()
      .join(', ')
      .replace(/, (?=[^,]*$)/, ', or ')
    const reason = `'${type}' is not a mark of this library, use ${names}`
    throw new Reader.FileError({ path: `${path}.type`, reason })
  }
  refuseCode(mark as Reader.Json, path)
  const own = Reader.open(mark, path, kind.keys)
  const { value } = own
  const axis = axisOf(own)
  const [x, y] = [channelsOf(own, 'x'), channelsOf(own, 'y')]
  // Every mark knows these keys, also one that ignores them, and no mistake
  // passes unseen.
  for (const key of ['name', 'group']) Reader.text(own, key)
  formatOf(own)
  Stacks.offsetOf(own)
  const { fill } = value
  if (typeof fill === 'string' && fill.startsWith('#'))
    throw new Reader.FileError({
      path: own.place('fill'),
      reason: `a color is an object: {"color": "${fill}"}`,
    })
  const rows = value['data'] === undefined ? data() : Rows.open(value['data'])
  const isUpright = growsUp(own, rows, (way) => typeOf(axis[way]))
  const all = [
    ['x', x],
    ['y', y],
  ] as const
  // The search for the kind of an axis names the mark, and the mark itself then
  // names the key.
  for (const [way, fields] of all)
    if (!typeOf(axis[way]))
      // A line ignores the ends beside its field, and they name a column too.
      for (const field of [...fields, value[`${way}1`], value[`${way}2`]])
        Rows.find(rows, field, path)
  for (const [way, fields] of all) {
    const isExact = kind.isSeries && value[way] !== undefined
    for (const field of fields)
      Rows.find(rows, field, isExact ? own.place(way) : path)
  }
  // Rules and words take no field in place of a color, and the check of the
  // mark says so.
  const keys = [
    ...(type === 'rule' || type === 'text' ? [] : ['fill', 'group']),
    ...(type === 'dot' ? ['size'] : []),
  ]
  for (const key of keys) Rows.find(rows, value[key], own.place(key))
  return { axis, data: rows, isUpright, kind, own, x, y }
}

/** Refuses the keys that hold code. */
export function refuseCode(mark: Reader.Json, path: string): void {
  for (const key of ['shape', 'style'])
    if (Object.hasOwn(mark, key)) {
      const reason = `${key} holds code. Only render, mount, and React take it`
      throw new Reader.FileError({ path: `${path}.${key}`, reason })
    }
}

/** Checks a field, a number, or a fixed name. */
export function check(reader: Reader.Reader, key: string): void {
  const { place, value } = reader
  const channel = value[key]
  if (channel === undefined || typeof channel === 'string') return
  const fail = (reason: string) =>
    new Reader.FileError({ path: place(key), reason })
  if (typeof channel === 'number') {
    if (!(Math.abs(channel) <= 1e100)) throw fail('the number is too large')
  } else if (
    typeof channel !== 'object' ||
    channel === null ||
    Array.isArray(channel)
  )
    throw fail('expected a field, a number, or {"value": "…"}')
  else {
    const own = Reader.open(channel, place(key), 'value')
    if (Reader.text(own, 'value') === undefined)
      throw new Reader.FileError({
        path: own.place('value'),
        reason: 'expected text',
      })
  }
}

/** Returns whether the first mark grows to the right. */
export function isLevel(marks: readonly Found[]): boolean {
  return marks.find(({ kind }) => kind.isSeries)?.isUpright === false
}

/** Checks that the bars of a chart have one direction. */
export function checkBars(marks: readonly Found[]): void {
  const bars = marks.filter(({ own }) => own.value['type'] === 'bar')
  const other = bars.find(({ isUpright }) => isUpright !== bars[0]?.isUpright)
  if (other)
    throw new Reader.FileError({
      path: other.own.path,
      reason: 'every bar grows along the same axis',
    })
}

/**
 * Returns the words for a chart with several marks. The first mark names it, or
 * the bars do.
 */
export function kindOf(marks: readonly Found[]): string {
  const names = marks.map(({ own }) => own.value['type'] as string)
  const [first = ''] = names.includes('bar') ? ['bar'] : names
  const isNamed = names.length === 1 || first !== 'rule'
  return isNamed
    ? `${first.charAt(0).toUpperCase()}${first.slice(1)} chart`
    : 'Chart'
}

/** Returns the options that bars, lines, and areas share. */
export function seriesOf(found: Found, context: Context): Options {
  const { axis, data, isUpright, own, x, y } = found
  const [bases, values] = isUpright ? [x, y] : [y, x]
  const isRange = own.value[isUpright ? 'y1' : 'x1'] !== undefined
  // The check of the cells comes later, and it refuses a range with one end.
  const [low = '', high = ''] = values
  const fields = isRange
    ? [Field.range(low, high)]
    : (values as readonly string[])
  const name = Reader.text(own, 'name')
  return {
    axis,
    data: own.value['data'] === undefined ? undefined : data,
    fill: fillOf(own, context.theme),
    look: lookOf(own, context.theme, {}, isUpright ? axis.y : axis.x),
    // A list of fields names each series by its field.
    name: values[1] === undefined || isRange ? name : undefined,
    x: isUpright ? (bases[0] as string) : fields,
    y: isUpright ? fields : (bases[0] as string),
  }
}

/** Returns whether the values of a mark grow along the upright axis. */
function growsUp(
  own: Reader.Reader,
  rows: readonly Chart.Row[],
  typeOf: (way: 'x' | 'y') => Scale.Scale | undefined,
): boolean {
  const {
    place,
    value: { x, x1, y, y1 },
  } = own
  const stated = Reader.choice(
    own,
    'along',
    { x: false, y: true },
    'expected x or y',
  )
  if (stated !== undefined) return stated
  if ((x1 === undefined) !== (y1 === undefined)) return x1 === undefined
  const [across, up] = [[x ?? []].flat(), [y ?? []].flat()]
  if (up.length > 1) return true
  if (across.length > 1) return false
  const [first, second] = [across[0], up[0]]
  if (first === undefined || second === undefined) return true
  if (typeOf('y') === Scale.band) return false
  if (
    typeOf('x') === Scale.band ||
    typeof first !== 'string' ||
    typeof second !== 'string'
  )
    return true
  Rows.find(rows, first, place('x'))
  Rows.find(rows, second, place('y'))
  return !Rows.isText(rows, second) || Rows.isText(rows, first)
}

/** Returns the names of the axes of a mark. */
function axisOf(reader: Reader.Reader): Found['axis'] {
  const {
    place,
    value: { axis },
  } = reader
  const names = { x: 'x', y: 'y' }
  if (axis !== undefined && typeof axis !== 'string' && !Array.isArray(axis))
    throw new Reader.FileError({
      path: place('axis'),
      reason: 'expected the name of an axis, or two names',
    })
  for (const name of [axis ?? []].flat()) {
    if (typeof name !== 'string')
      throw new Reader.FileError({
        path: place('axis'),
        reason: 'expected the name of an axis',
      })
    if (!/^[xy]/.test(name))
      throw new Reader.FileError({
        path: place('axis'),
        reason: 'the name of an axis starts with x or y',
      })
    names[name[0] as 'x' | 'y'] = name
  }
  return names
}

/** Returns the fields and the constants of a mark on one axis. */
function channelsOf(own: Reader.Reader, way: 'x' | 'y'): readonly Channel[] {
  const { place, value } = own
  const list = value[way]
  if (Array.isArray(list)) {
    if (list.some((field) => typeof field !== 'string'))
      throw new Reader.FileError({
        path: place(way),
        reason: 'a list holds field names',
      })
    if (!list.length)
      throw new Reader.FileError({
        path: place(way),
        reason: 'the list is empty',
      })
  } else check(own, way)
  const ends = [`${way}1`, `${way}2`]
  for (const key of ends) check(own, key)
  const found =
    list === undefined
      ? ends.map((key) => value[key]).filter((end) => end !== undefined)
      : [list].flat()
  return found as unknown as readonly Channel[]
}

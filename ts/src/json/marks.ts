/** @module The keys that every mark of a chart file has. */
import type { Range, Row, Scale } from '../internal/types.js'
import { range } from '../range.js'
import { band } from '../scales/band.js'
import { fillOf, lookOf } from './paints.js'
import * as Reader from './reader.js'
import type { Channel, Context, Found, Kind } from './registry.js'

/** Keys that every mark accepts. */
const common =
  'along axis dash data ends fill fill_opacity format layer name opacity stroke stroke_width ' +
  'type x x1 x2 y y1 y2'

/**
 * Opens a mark, and finds its axes and its direction. `typeOf` returns a scale that the file fixes.
 */
export function open(
  data: readonly Row[], mark: unknown, path: string, kinds: Readonly<Record<string, Kind>>,
  typeOf: (axis: string) => Scale | undefined,
): Found {
  const type = (mark as Reader.Json | undefined)?.['type'] as string
  const kind = Object.hasOwn(kinds, type) ? kinds[type]! : undefined
  if (!kind)
    throw new Reader.FileError(
      `${path}.type`, `expected one of: ${Object.keys(kinds).sort().join(', ')}`,
    )
  const own = Reader.open(mark, path, `${common} ${kind.keys}`)
  const { value } = own
  const axis = axisOf(own)
  const [x, y] = [channelsOf(own, 'x'), channelsOf(own, 'y')]
  const rows = value['data'] ?? data
  if (!Array.isArray(rows)) throw new Reader.FileError(own.place('data'), 'expected a list of rows')
  const isRange = { x: value['x1'] !== undefined, y: value['y1'] !== undefined }
  if ((!x.length && !y.length) || (kind.isSeries && (!x.length || !y.length)))
    throw new Reader.FileError(own.place(x.length ? 'y' : 'x'), 'expected the name of a field')

  const isText = (field: Channel) => {
    const cells = rows.map((row: Row) => row[field as string]).filter((cell) => cell != null)
    return cells.length > 0 && cells.every((cell) => typeof cell !== 'number')
  }
  const isUpright = (() => {
    const stated = Reader.choice(own, 'along', { x: false, y: true })
    if (stated !== undefined) return stated
    if (isRange.x !== isRange.y) return isRange.y
    if (y.length > 1 || x.length > 1) return y.length > 1
    if (x.length !== 1 || y.length !== 1) return true
    if (typeOf(axis.y) === band) return false
    if (typeOf(axis.x) === band) return true
    if (typeof x[0] !== 'string' || typeof y[0] !== 'string') return true
    return !isText(y[0]) || isText(x[0])
  })()
  return { axis, data: rows, isUpright, kind, own, x, y }
}

/** Returns the names of the axes of a mark. */
function axisOf({ place, value: { axis } }: Reader.Reader): Found['axis'] {
  const names = { x: 'x', y: 'y' }
  for (const name of [axis ?? []].flat()) {
    if (typeof name !== 'string' || !/^[xy]/.test(name))
      throw new Reader.FileError(place('axis'), 'expected names that start with x or y')
    names[name[0] as 'x' | 'y'] = name
  }
  return names
}

/** Returns the fields and the constants of a mark on one axis. */
function channelsOf(own: Reader.Reader, way: 'x' | 'y'): readonly Channel[] {
  const { place, value } = own
  const ends = [value[`${way}1`], value[`${way}2`]].filter((end) => end !== undefined)
  if (ends.length === 1)
    throw new Reader.FileError(own.path, `a range needs ${way}1 and ${way}2`)
  if (ends[0] !== undefined && value[way] !== undefined)
    throw new Reader.FileError(own.path, `use ${way}, or ${way}1 with ${way}2`)
  const all = value[way] === undefined ? ends : [value[way]].flat()
  for (const channel of all) {
    if (typeof channel === 'object' && channel !== null)
      Reader.text(Reader.open(channel, place(way), 'value'), 'value')
    else if (typeof channel !== 'string' && !Number.isFinite(channel))
      throw new Reader.FileError(place(way), 'expected the name of a field, or a number')
  }
  return all as unknown as readonly Channel[]
}

/** Returns whether every mark grows to the right. A chart has one direction. */
export function isLevel(marks: readonly Found[]): boolean {
  const series = marks.filter(({ kind }) => kind.isSeries)
  const isLevel = series[0]?.isUpright === false
  const other = series.find(({ isUpright }) => isUpright === isLevel)
  if (other)
    throw new Reader.FileError(other.own.path, 'every mark of this version grows along one axis')
  return isLevel
}

/** Returns the words for a chart with several marks. The first mark names it, or the bars do. */
export function kindOf(marks: readonly Found[]): string {
  const names = marks.map(({ own }) => own.value['type'] as string)
  const [first = ''] = names.includes('bar') ? ['bar'] : names
  const isNamed = names.length === 1 || first !== 'rule'
  return isNamed ? `${first[0]!.toUpperCase()}${first.slice(1)} chart` : 'Chart'
}

/** Returns the options that bars, lines, and areas share. */
export function seriesOf({ axis, data, isUpright, own, x, y }: Found, context: Context) {
  const isRange = own.value[isUpright ? 'y1' : 'x1'] !== undefined
  const values = isUpright ? y : x
  const [low, high] = values
  const fields: readonly (Range | string)[] = isRange
    ? [range(endOf(low!), endOf(high!))]
    : (values as readonly string[])
  const isField = (channel: unknown) => typeof channel === 'string'
  if (!isField((isUpright ? x : y)[0]) || (!isRange && !fields.every(isField)))
    throw new Reader.FileError(own.path, 'expected fields, use a rule for a constant')
  return {
    axis,
    data: own.value['data'] === undefined ? undefined : data,
    fill: fillOf(own, context.theme),
    look: lookOf(own, context.theme, {}, isUpright ? axis.y : axis.x),
    // A list of fields names each series by its field.
    name: values[1] === undefined || isRange ? Reader.text(own, 'name') : undefined,
    x: isUpright ? (x[0] as string) : fields,
    y: isUpright ? fields : (y[0] as string),
  }
}

const endOf = (channel: Channel) => (typeof channel === 'object' ? channel.value : channel)

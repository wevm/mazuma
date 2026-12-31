/** @module The keys that every mark of a chart file has. */
import type { Range, Row, Scale } from '../internal/types.js'
import { range } from '../range.js'
import { band } from '../scales/band.js'
import { fillOf, lookOf } from './paints.js'
import * as Reader from './reader.js'
import type { Channel, Context, Found, Kind } from './registry.js'
import * as Rows from './rows.js'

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
  if (!kind) {
    const names = Object.keys(kinds).sort().join(', ').replace(/, (?=[^,]*$)/, ', or ')
    const name = typeof type === 'string' ? type : ''
    const reason = `'${name}' is not a mark of this library, use ${names}`
    throw new Reader.FileError(`${path}.type`, reason)
  }
  for (const key of ['shape', 'style'])
    if (Object.hasOwn(mark as object, key)) {
      const reason = `${key} holds code. Only render, mount, and React take it`
      throw new Reader.FileError(`${path}.${key}`, reason)
    }
  const own = Reader.open(mark, path, `${common} ${kind.keys}`)
  const { value } = own
  const axis = axisOf(own)
  const [x, y] = [channelsOf(own, 'x', kind), channelsOf(own, 'y', kind)]
  const rows = value['data'] === undefined ? data : Rows.open(value['data'])
  const isRange = { x: value['x1'] !== undefined, y: value['y1'] !== undefined }
  if ((!x.length && !y.length) || (kind.isSeries && (!x.length || !y.length))) {
    const way = x.length ? 'y' : 'x'
    if (!kind.isSeries) throw new Reader.FileError(path, `${type} needs x or y`)
    throw new Reader.FileError(own.place(way), `${type} needs ${way}`)
  }

  const isText = (field: Channel) => {
    const cells = rows.map((row: Row) => row[field as string]).filter((cell) => cell != null)
    return cells.length > 0 && cells.every((cell) => typeof cell !== 'number')
  }
  const isUpright = (() => {
    const stated = Reader.choice(own, 'along', { x: false, y: true }, 'expected x or y')
    if (stated !== undefined) return stated
    if (isRange.x !== isRange.y) return isRange.y
    if (y.length > 1 || x.length > 1) return y.length > 1
    if (x.length !== 1 || y.length !== 1) return true
    if (typeOf(axis.y) === band) return false
    if (typeOf(axis.x) === band) return true
    if (typeof x[0] !== 'string' || typeof y[0] !== 'string') return true
    for (const [way, field] of [['x', x[0]], ['y', y[0]]] as const)
      Rows.find(rows, field, own.place(way))
    return !isText(y[0]) || isText(x[0])
  })()
  for (const field of [...x, ...y, value['x1'], value['x2'], value['y1'], value['y2']])
    Rows.find(rows, field, path)
  // A mark without words has a format and a name too, and a mistake there never passes unseen.
  for (const key of ['format', 'name']) Reader.text(own, key)
  const { fill } = value
  if (typeof fill === 'string' && fill.startsWith('#'))
    throw new Reader.FileError(own.place('fill'), `a color is an object: {"color": "${fill}"}`)
  for (const key of ['fill', 'group', 'size']) Rows.find(rows, value[key], own.place(key))
  return { axis, data: rows, isUpright, kind, own, x, y }
}

/** Returns the names of the axes of a mark. */
function axisOf({ place, value: { axis } }: Reader.Reader): Found['axis'] {
  const names = { x: 'x', y: 'y' }
  if (axis !== undefined && typeof axis !== 'string' && !Array.isArray(axis))
    throw new Reader.FileError(place('axis'), 'expected the name of an axis, or two names')
  for (const name of [axis ?? []].flat()) {
    if (typeof name !== 'string')
      throw new Reader.FileError(place('axis'), 'expected the name of an axis')
    if (!/^[xy]/.test(name))
      throw new Reader.FileError(place('axis'), 'the name of an axis starts with x or y')
    names[name[0] as 'x' | 'y'] = name
  }
  return names
}

/** Returns the fields and the constants of a mark on one axis. */
function channelsOf(own: Reader.Reader, way: 'x' | 'y', kind: Kind): readonly Channel[] {
  const { place, value } = own
  const list = value[way]
  if (Array.isArray(list)) {
    if (!list.length) throw new Reader.FileError(place(way), 'the list is empty')
    if (list.some((field) => typeof field !== 'string'))
      throw new Reader.FileError(place(way), 'a list holds field names')
  }
  for (const key of [way, `${way}1`, `${way}2`])
    if (key !== way || !Array.isArray(list)) check(own, key)
  const ends = [value[`${way}1`], value[`${way}2`]].filter((end) => end !== undefined)
  const isWhole = list === undefined || kind.isSeries
  if (ends.length === 1 && isWhole && list === undefined) {
    const reason = kind.isSeries ? `a range needs ${way}1 and ${way}2` : pairOf(way)
    throw new Reader.FileError(own.path, reason)
  }
  if (ends[0] !== undefined && !isWhole)
    throw new Reader.FileError(own.path, ends[1] === undefined ? pairOf(way) : eitherOf(way))
  const all = list === undefined ? ends : [list].flat()
  return all as unknown as readonly Channel[]
}

const pairOf = (way: string) => `${way}1 and ${way}2 belong together`
const eitherOf = (way: string) => `use ${way}, or ${way}1 with ${way}2`

/** Checks a field, a number, or a fixed name. */
export function check({ place, value }: Reader.Reader, key: string): void {
  const channel = value[key]
  if (channel === undefined || typeof channel === 'string') return
  const fail = (reason: string) => new Reader.FileError(place(key), reason)
  if (typeof channel === 'number') {
    if (!(Math.abs(channel) <= 1e100)) throw fail('the number is too large')
  } else if (typeof channel !== 'object' || channel === null || Array.isArray(channel))
    throw fail('expected a field, a number, or {"value": "…"}')
  else {
    const own = Reader.open(channel, place(key), 'value')
    if (Reader.text(own, 'value') === undefined)
      throw new Reader.FileError(own.place('value'), 'expected text')
  }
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
  const way = isUpright ? 'y' : 'x'
  const isRange = own.value[`${way}1`] !== undefined
  const values = isUpright ? y : x
  if (own.value[way] !== undefined && (isRange || own.value[`${way}2`] !== undefined))
    throw new Reader.FileError(
      own.path,
      isRange && own.value[`${way}2`] !== undefined
        ? eitherOf(way) : `a range needs ${way}1 and ${way}2`,
    )
  const [low, high] = values
  const fields: readonly (Range | string)[] = isRange
    ? [range(endOf(low!), endOf(high!))]
    : (values as readonly string[])
  const isField = (channel: unknown) => typeof channel === 'string'
  const name = Reader.text(own, 'name')
  const bases = isUpright ? x : y
  if (bases[1] !== undefined)
    throw new Reader.FileError(own.place(isUpright ? 'x' : 'y'), 'this axis takes one field')
  for (const [way, all] of [['x', x], ['y', y]] as const)
    if (!all.every(isField) && !(isRange && all === values))
      throw new Reader.FileError(own.place(way), 'expected a field, use a rule for a constant')
  return {
    axis,
    data: own.value['data'] === undefined ? undefined : data,
    fill: fillOf(own, context.theme),
    look: lookOf(own, context.theme, {}, isUpright ? axis.y : axis.x),
    // A list of fields names each series by its field.
    name: values[1] === undefined || isRange ? name : undefined,
    x: isUpright ? (x[0] as string) : fields,
    y: isUpright ? fields : (y[0] as string),
  }
}

const endOf = (channel: Channel) => (typeof channel === 'object' ? channel.value : channel)

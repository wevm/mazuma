/** @module Reads a chart file. It knows every part, so an app that imports it has them all. */
import type { Chart, Mark, Summary } from './chart.js'
import { ruleCursor } from './cursor.js'
import * as Curves from './curve.js'
import { date } from './date.js'
import * as Dates from './internal/dates.js'
import * as Reader from './internal/reader.js'
import type { Axis, Row, Scale } from './internal/scene.js'
import { keys } from './keys.js'
import { label } from './label.js'
import { legend } from './legend.js'
import { level } from './level.js'
import { bar } from './marks/bar.js'
import { line } from './marks/line.js'
import { number } from './number.js'
import { band } from './scales/band.js'
import { linear } from './scales/linear.js'
import { time } from './scales/time.js'
import * as Summaries from './summary.js'
import type { Paint } from './theme.js'
import { tint } from './tint.js'
import { tooltip } from './tooltip.js'

export { FileError } from './internal/reader.js'

/** The limits of the picture in pixels. */
const least = 40
const most = 4096

const curves: Readonly<Record<string, Curves.Curve>> = {
  linear: Curves.straight,
  monotone: Curves.monotone,
  step: Curves.step,
  step_after: Curves.stepAfter,
  step_before: Curves.stepBefore,
}
const scales: Readonly<Record<string, Scale>> = { category: band, linear, time }
const summaries: Readonly<Record<string, Summary>> = { ...Summaries }

/** A mark of the file, before its parts are known. */
type Found = {
  /** The axis with the values. */
  readonly along: 'x' | 'y'
  readonly isBar: boolean
  readonly own: Reader.Reader
  readonly x: readonly string[]
  readonly y: readonly string[]
}

/**
 * Reads a chart file, and picks the parts that it needs. The columns of the data decide between
 * names, numbers, and dates, unless the file states the type of an axis.
 */
export function fromJson(file: object | string): Chart {
  const json: unknown = typeof file === 'string' ? JSON.parse(file) : file
  const known = 'axes data height legend marks subtitle summary title tooltip width'
  const own = Reader.open(json, '', known)
  const { axes = {}, data = [], marks } = own.value
  if (!Array.isArray(data)) throw new Reader.FileError('data', 'expected a list of objects')
  if (!Array.isArray(marks) || !marks[0])
    throw new Reader.FileError('marks', 'expected a list with one mark or more')
  const sides = Reader.open(axes, 'axes', 'x y')
  const readers = { x: readAxis(sides, 'x'), y: readAxis(sides, 'y') }
  const found = marks.map((mark, i) => find(data, mark, `marks[${i}]`, readers))
  const isLive = Reader.flag(own, 'tooltip') !== false
  return {
    axes: { x: toAxis(readers.x, 'x', data, found), y: toAxis(readers.y, 'y', data, found) },
    cursor: isLive && found.some(({ isBar }) => !isBar) ? ruleCursor() : undefined,
    data,
    height: Reader.number(own, 'height', least, most),
    keys: isLive ? keys() : undefined,
    legend: Reader.flag(own, 'legend') === false ? tint : legend(),
    marks: found.map(toMark),
    subtitle: Reader.text(own, 'subtitle'),
    summary: Reader.choice(own, 'summary', summaries),
    title: Reader.text(own, 'title'),
    tooltip: isLive ? tooltip() : undefined,
    width: Reader.number(own, 'width', least, most),
  }
}

const readAxis = (sides: Reader.Reader, name: string): Reader.Reader =>
  Reader.open(sides.value[name] ?? {}, `axes.${name}`, 'domain format grid hidden ticks type')

const typeOf = (axis: Reader.Reader): Scale | undefined =>
  axis.value['type'] === 'auto' ? undefined : Reader.choice(axis, 'type', scales)

/** Opens a mark, and finds the axis that measures its values. */
function find(
  data: readonly Row[], mark: unknown, path: string, axes: { x: Reader.Reader; y: Reader.Reader },
): Found {
  const type = (mark as Reader.Json | undefined)?.['type']
  if (type !== 'bar' && type !== 'line')
    throw new Reader.FileError(`${path}.type`, 'expected one of: bar, line')
  const isBar = type === 'bar'
  const known = `along fill ${isBar ? 'label stack' : 'curve points'} type x y`
  const own = Reader.open(mark, path, known)
  const [x, y] = [Reader.fields(own, 'x'), Reader.fields(own, 'y')]
  const isText = (field: string) => {
    const cells = data.map((row) => row[field] ?? null).filter((cell) => cell !== null)
    return cells.length > 0 && cells.every((cell) => typeof cell !== 'number')
  }
  const along = (() => {
    const stated = Reader.choice(own, 'along', { x: 'x', y: 'y' } as const)
    if (stated) return stated
    if (y[1]) return 'y'
    if (x[1] || typeOf(axes.y) === band) return 'x'
    if (typeOf(axes.x) === band) return 'y'
    return !isText(y[0]!) || isText(x[0]!) ? 'y' : 'x'
  })()
  return { along, isBar, own, x, y }
}

/** Picks the scale of an axis from its columns. Empty cells do not count. */
function detect(data: readonly Row[], fields: readonly string[], hasBars: boolean): Scale {
  const isDate = (cell: unknown) => typeof cell === 'string' && Dates.parse(cell) !== undefined
  const kinds = fields.flatMap((field) => {
    const cells = data.map((row) => row[field] ?? null).filter((cell) => cell !== null)
    if (!cells.length) return []
    if (cells.every(isDate)) return [time]
    return [cells.every((cell) => typeof cell === 'number') ? linear : band]
  })
  if (kinds.includes(band)) return band
  if (kinds.includes(time)) return time
  // A bar on numbers names each of them, as in one bar for each year.
  return hasBars ? band : linear
}

function toAxis(
  own: Reader.Reader, name: 'x' | 'y', data: readonly Row[], marks: readonly Found[],
): Axis {
  const fields = marks.flatMap((mark) => mark[name])
  const hasBars = marks.some(({ along, isBar }) => isBar && along !== name)
  const scale = typeOf(own) ?? detect(data, fields, hasBars)
  const pattern = Reader.text(own, 'format')
  const toFormat = scale === time ? date : number
  const format = (() => {
    try {
      return pattern === undefined ? undefined : toFormat(pattern)
    } catch (error) {
      throw new Reader.FileError(own.place('format'), (error as Error).message)
    }
  })()
  return {
    domain: toDomain(own),
    format,
    grid: Reader.flag(own, 'grid'),
    hidden: Reader.flag(own, 'hidden'),
    scale,
    ticks: Reader.number(own, 'ticks', 1, 100),
  }
}

/** Reads the two ends of an axis. An end is a number, a date, or `null` for the end of the data. */
function toDomain({ place, value: { domain } }: Reader.Reader): Axis['domain'] {
  if (domain === undefined) return undefined
  const ends = [domain].flat().map((end) => {
    if (end === null || end === 'auto') return null
    const at = typeof end === 'string' ? Dates.parse(end) : end
    return Number.isFinite(at) ? (at as number) : undefined
  })
  const [lo, hi] = ends
  if (ends.length !== 2 || lo === undefined || hi === undefined)
    throw new Reader.FileError(place('domain'), "expected two ends, such as [0, 'auto']")
  if (lo !== null && hi !== null && lo >= hi)
    throw new Reader.FileError(place('domain'), 'the first end must be below the second')
  return [lo, hi]
}

function toMark({ along, isBar, own, x, y }: Found): Mark {
  const shared = {
    along: along === 'x' ? level : undefined,
    fill: toFill(own),
    x: along === 'x' ? x : x[0]!,
    y: along === 'y' ? y : y[0]!,
  }
  if (!isBar) {
    const points = Reader.flag(own, 'points')
    return line({ ...shared, curve: Reader.choice(own, 'curve', curves), points })
  }
  const values = Reader.flag(own, 'label') ? label() : undefined
  return bar({ ...shared, label: values, stack: Reader.flag(own, 'stack') })
}

/** Returns the field that names the series, or a color for light and for dark pages. */
function toFill({ place, value: { fill } }: Reader.Reader): Paint | string | undefined {
  if (fill === undefined || typeof fill === 'string') return fill
  const own = Reader.open(fill, place('fill'), 'color dark')
  const read = (key: string) => {
    const color = Reader.text(own, key)
    if (color === undefined || /^#[0-9a-f]{6}$/i.test(color)) return color
    throw new Reader.FileError(own.place(key), "expected a color such as '#0088FF'")
  }
  const color = read('color')
  if (!color) throw new Reader.FileError(own.place('color'), 'expected a color')
  return [color, read('dark') ?? color]
}

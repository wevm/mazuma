/**
 * @module Reads a chart file. It knows every part, so an app that imports it
 * has them all.
 */
import type * as Chart from './Chart.js'
import * as Mark from './Mark.js'
import * as Scale from './Scale.js'
import type * as Theme_ from './Theme.js'
import { area } from './internal/json/area.js'
import * as Axes from './internal/json/axes.js'
import { bar } from './internal/json/bar.js'
import { cell } from './internal/json/cell.js'
import { dot } from './internal/json/dot.js'
import { legend } from './internal/json/legend.js'
import { line } from './internal/json/line.js'
import { linear } from './internal/json/linear.js'
import { log } from './internal/json/log.js'
import * as Marks from './internal/json/marks.js'
import { motion } from './internal/json/motion.js'
import { polar } from './internal/json/polar.js'
import { power } from './internal/json/power.js'
import * as Reader from './internal/json/reader.js'
import type * as Registry from './internal/json/registry.js'
import { round } from './internal/json/round.js'
import * as Rows from './internal/json/rows.js'
import { rule } from './internal/json/rule.js'
import { summary } from './internal/json/summary.js'
import { text } from './internal/json/text.js'
import * as Theme from './internal/json/theme.js'
import { time } from './internal/json/time.js'
import { tooltip } from './internal/json/tooltip.js'
import * as Ways from './internal/json/ways.js'
import { zoom } from './internal/json/zoom.js'

export { FileError } from './internal/json/reader.js'

/**
 * Everything that a file can name. A new part adds one line here, and one file
 * in `internal/json/`.
 */
const parts: readonly Registry.Registration[] = [
  area,
  bar,
  cell,
  dot,
  legend,
  line,
  linear,
  log,
  polar,
  power,
  round,
  rule,
  summary,
  text,
  time,
  tooltip,
  zoom,
  // A range of the reader changes each new drawing before the marks move to it.
  motion,
]

/** The limits of the picture in pixels. */
const least = 40
const most = 4096

/** What one way to read a file finds. `extend` then adds the other keys. */
type Body = Pick<Chart.Chart, 'axes' | 'data' | 'marks'>

/**
 * Reads a chart file, and picks the parts that it needs. The columns of the
 * data decide between names, numbers, and dates, unless the file states the
 * type of an axis.
 *
 * @example
 * ```ts
 * import { Chart, ChartFile } from '@wevm/sanguine'
 *
 * const chart = ChartFile.parse({
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [{ type: 'bar', x: 'month', y: 'revenue' }],
 *   title: 'Revenue',
 * })
 *
 * Chart.toSvg(chart)
 * // '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="384" …'
 * ```
 *
 * @param file - The text of a chart file, or the object in it.
 * @param options - The functions of an application. A file cannot hold them.
 * @returns A chart for `Chart.mount`, `Chart.toSvg`, or `Chart.toHtml`.
 */
export function parse(
  file: object | string,
  options: parse.Options = {},
): Chart.Chart {
  const json = typeof file === 'string' ? JSON.parse(file) : file
  const other = parts.find((part) => part.file?.claims(json))?.file
  const own = open(json, other?.keys)
  const marks = marksOf(own)
  const theme = Theme.read(own)
  const heading = {
    title: Reader.text(own, 'title'),
    subtitle: Reader.text(own, 'subtitle'),
    width: Reader.number(own, 'width', least, most),
    height: Reader.number(own, 'height', least, most),
    theme,
  }
  const scales = Object.assign(
    { category: Scale.band },
    ...parts.map((part) => part.scales),
  )
  if (other) {
    const { chart: body, finish } = other.read(own, theme, scales)
    const context = { found: [], isLevel: false, options, theme }
    const chart = extend(own, { ...heading, ...body }, context)
    return { ...chart, ...finish(chart) }
  }
  const { body, context } = read(own, marks, scales, options, theme)
  return extend(own, { ...heading, ...body }, context)
}

export declare namespace parse {
  /** The functions of an application. A chart file cannot hold them. */
  type Options = Registry.Options
  /** The text of a file can also be no JSON. */
  type ErrorType = Reader.FileError | SyntaxError
}

/** Opens the file. An unknown key is an error. */
function open(json: unknown, more = ''): Reader.Reader {
  const own = `axes data height margin marks subtitle title width ${Theme.keys}`
  const extra = parts.flatMap(({ chart }) => chart?.keys ?? [])
  return Reader.open(json, '', [own, ...extra, more].join(' '))
}

/** Returns the marks of a file, before a check of each one. */
function marksOf(own: Reader.Reader): readonly Reader.Json[] {
  const { marks } = own.value
  const fail = (reason: string) =>
    new Reader.FileError({ path: 'marks', reason })
  if (marks === undefined) throw fail('a chart needs a list of marks')
  if (!Array.isArray(marks)) throw fail('expected a list')
  if (!marks.length) throw fail('a chart needs one mark or more')
  if (marks.length > 256) throw fail('a chart holds 256 marks or fewer')
  return marks
}

/**
 * Reads the other keys of a file. A part can change what the last one added.
 */
function extend(
  own: Reader.Reader,
  chart: Chart.Chart,
  context: Registry.Context,
): Chart.Chart {
  return parts.reduce(
    (chart, part) => ({ ...chart, ...part.chart?.read(own, chart, context) }),
    chart,
  )
}

/** Reads the marks and the axes of a chart with straight axes. */
function read(
  own: Reader.Reader,
  marks: readonly Reader.Json[],
  scales: NonNullable<Registry.Registration['scales']>,
  options: parse.Options,
  theme: Theme_.Theme,
): { readonly body: Body; readonly context: Registry.Context } {
  const { data: table } = own.value
  let data: readonly Chart.Row[] | undefined
  const rows = () =>
    (data ??= table === undefined ? Rows.absent : Rows.open(table))
  const kinds = Object.assign({}, ...parts.map((part) => part.marks))
  const opened = Axes.open(own)
  const typeOf = (name: string) => Axes.typeOf(opened, scales, name)
  const found = marks.map((mark, i) =>
    Marks.open(rows, mark, `marks[${i}]`, kinds, typeOf),
  )

  const names = new Set(found.flatMap(({ axis }) => [axis.x, axis.y]))
  const scaleOf = Axes.scalesOf(found, names, typeOf)
  Axes.check(opened, found)
  const isLevel = Marks.isLevel(found)
  const context: Registry.Context = { found, isLevel, options, theme }
  // A mistake in an option comes before one that only the rows show.
  const layers = found.map((mark) => ({
    found: mark,
    mark: Rows.known(mark, Ways.read(mark, context)),
  }))
  if (rows() === Rows.absent) Rows.checkAbsent(marks)
  for (const mark of found) Rows.check(mark, scaleOf)
  Marks.checkBars(found)
  const axes = Axes.readAll(opened, scaleOf)
  const isMixed = Ways.areMixed(found, isLevel)
  const body: Body = {
    axes,
    data: rows(),
    marks: [...inOrder(layers), ...(isMixed ? [Ways.settle] : [])],
  }
  const margin = Axes.marginOf(own)
  const needsFrame =
    isLevel ||
    isMixed ||
    margin !== undefined ||
    Object.values(axes).some(Axes.isRich) ||
    needsFrameOf(own, found, scaleOf)
  return {
    body: needsFrame ? Axes.withFrame(body, axes, margin, isLevel) : body,
    context,
  }
}

/** Returns whether the marks need the frame with every option of an axis. */
function needsFrameOf(
  own: Reader.Reader,
  found: readonly Registry.Found[],
  scales: Rows.Scales,
): boolean {
  return (
    // A chart of rules has no axis with positions.
    !found.some(({ kind }) => kind.isSeries) ||
    // The usual frame has the axes `x` and `y`, and a line at each zero. The
    // zero of a time is a day in 1970.
    [...scales.keys()].some((name) => name.length > 1) ||
    found.some(({ axis, isUpright, kind }) => {
      const scale = scales.get(isUpright ? axis.y : axis.x)
      return kind.isSeries && !!scale?.unit
    }) ||
    parts.some((part) => part.needsFrame?.(own, found))
  )
}

/**
 * Reads marks with constants last, because a constant may name a category of
 * the data. The marks then lie above each other by their layers.
 */
function inOrder(
  marks: readonly {
    readonly found: Registry.Found
    readonly mark: Mark.Mark
  }[],
): readonly Mark.Mark[] {
  const layers = marks.map(({ found: { own, x, y }, mark }, place) => ({
    isFixed: [...x, ...y].every((channel) => typeof channel !== 'string'),
    layer: Reader.number(own, 'layer', -1e6, 1e6) ?? 0,
    mark,
    place,
  }))
  const last = layers.length - 1
  if (
    layers.every(
      ({ isFixed, layer, place }) => !layer && (!isFixed || place === last),
    )
  )
    return layers.map(({ mark }) => mark)
  // Equal layers keep the order of the file, also when a constant is read late.
  const ranks = [...layers].sort(
    (a, b) => a.layer - b.layer || a.place - b.place,
  )
  const sorted = [...layers].sort(
    (a, b) => Number(a.isFixed) - Number(b.isFixed),
  )
  const all = Mark.layered(
    ...sorted.map((own) => ({ layer: ranks.indexOf(own), mark: own.mark })),
  )
  return [
    (scene) => {
      const draw = all(scene)
      // The first mark of the file names the chart, and not the first one that
      // the chart reads.
      scene.kind = Marks.kindOf(marks.map(({ found }) => found))
      return draw
    },
  ]
}

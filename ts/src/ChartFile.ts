/**
 * @module Reads a chart file. It knows every part, so an app that imports it
 * has them all.
 */
import type * as Chart from './Chart.js'
import * as Mark from './Mark.js'
import * as Scale from './Scale.js'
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

/**
 * Reads a chart file, and picks the parts that it needs. The columns of the
 * data decide between names, numbers, and dates, unless the file states the
 * type of an axis. `options` holds the functions of an application, because a
 * file cannot hold them.
 */
export function parse(
  file: object | string,
  options: parse.Options = {},
): Chart.Chart {
  const json = typeof file === 'string' ? JSON.parse(file) : file
  const other = parts.find((part) => part.file?.claims(json))?.file
  const own = open(json, other?.keys)
  const { data: table, marks } = own.value
  if (marks === undefined)
    throw new Reader.FileError({
      path: 'marks',
      reason: 'a chart needs a list of marks',
    })
  if (!Array.isArray(marks))
    throw new Reader.FileError({ path: 'marks', reason: 'expected a list' })
  if (!marks.length)
    throw new Reader.FileError({
      path: 'marks',
      reason: 'a chart needs one mark or more',
    })
  if (marks.length > 256)
    throw new Reader.FileError({
      path: 'marks',
      reason: 'a chart holds 256 marks or fewer',
    })
  const theme = Theme.read(own)
  const heading = {
    title: Reader.text(own, 'title'),
    subtitle: Reader.text(own, 'subtitle'),
    width: Reader.number(own, 'width', least, most),
    height: Reader.number(own, 'height', least, most),
    theme,
  }
  // A part can extend what the parts before it added.
  const extend = (chart: Chart.Chart, context: Registry.Context) =>
    parts.reduce<Chart.Chart>(
      (chart, part) => ({ ...chart, ...part.chart?.read(own, chart, context) }),
      chart,
    )
  const scales = Object.assign(
    { category: Scale.band },
    ...parts.map((part) => part.scales),
  )
  if (other) {
    const { chart: marked, finish } = other.read(own, theme, scales)
    const chart = extend(
      { ...heading, ...marked },
      { found: [], isLevel: false, options, theme },
    )
    return { ...chart, ...finish(chart) }
  }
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
  const scaleOf = new Map<string, Scale.Scale>(
    [...names].map((name) => [name, typeOf(name) ?? Axes.detect(found, name)]),
  )
  Axes.check(opened, found)
  const isLevel = Marks.isLevel(found)
  const context: Registry.Context = { found, isLevel, options, theme }
  // A mistake in an option comes before one that only the rows show.
  const read = found.map((mark) => Rows.known(mark, Ways.read(mark, context)))
  if (rows() === Rows.absent) Rows.checkAbsent(marks)
  for (const mark of found) Rows.check(mark, (name) => scaleOf.get(name)!)
  Marks.checkBars(found)
  const axes = Object.fromEntries(
    [...scaleOf].map(([name, scale]) => [
      name,
      Axes.read(opened.get(name), scale),
    ]),
  )
  const isMixed = Ways.areMixed(found, isLevel)
  const chart: Chart.Chart = {
    ...heading,
    axes,
    data: rows(),
    marks: [...inOrder(found, read), ...(isMixed ? [Ways.settle] : [])],
  }
  const margin = Axes.marginOf(own)
  // The usual frame has a line at each zero, and the zero of a time is a day in
  // 1970.
  const hasTimes = found.some(
    ({ axis, isUpright, kind }) =>
      kind.isSeries && !!scaleOf.get(isUpright ? axis.y : axis.x)!.unit,
  )
  const needsFrame =
    hasTimes ||
    isLevel ||
    isMixed ||
    [...names].some((name) => name[1]) ||
    margin !== undefined ||
    Object.values(axes).some(Axes.isRich) ||
    // A chart of rules has no axis with positions.
    !found.some(({ kind }) => kind.isSeries) ||
    parts.some((part) => part.needsFrame?.(own, found))
  const framed = needsFrame
    ? Axes.withFrame(chart, axes, margin, isLevel)
    : chart
  return extend(framed, context)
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

/**
 * Reads marks with constants last, because a constant may name a category of
 * the data. The marks then lie above each other by their layers.
 */
function inOrder(
  found: readonly Registry.Found[],
  marks: readonly Mark.Mark[],
): readonly Mark.Mark[] {
  const layers = found.map(({ own, x, y }, i) => ({
    isFixed: [...x, ...y].every((channel) => typeof channel !== 'string'),
    layer: Reader.number(own, 'layer', -1e6, 1e6) ?? 0,
    mark: marks[i]!,
    place: i,
  }))
  const count = layers.length
  if (
    layers.every(
      ({ isFixed, layer }, i) => !layer && (!isFixed || i === count - 1),
    )
  )
    return marks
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
      scene.kind = Marks.kindOf(found)
      return draw
    },
  ]
}

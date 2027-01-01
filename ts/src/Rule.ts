/** @module Lines across the plot, and segments between two values. */
import type * as Axis from './Axis.js'
import type * as Chart from './Chart.js'
import type * as Look from './Look.js'
import type * as Mark from './Mark.js'
import type * as Scene from './Scene.js'
import type * as Theme from './Theme.js'
import * as Numbers from './internal/numbers.js'
import { holds } from './internal/scene.js'
import * as Spots from './internal/spots.js'
import * as Track from './internal/track.js'

/** One rule with its place in pixels. */
export type Line = {
  /** Whether the rule goes from left to right. */
  readonly isLevel: boolean
  /** The row of the data behind the rule. */
  readonly row: Chart.Row
  /** The number that the rule marks. A rule at a name has none. */
  readonly value: number | undefined
  /** The left end of a level rule. */
  readonly x1: number
  /** The right end of a level rule. */
  readonly x2: number
  /** The end of an upright rule at its first value. */
  readonly y1: number
  /** The end of an upright rule at its last value. */
  readonly y2: number
}

/**
 * Draws a line at `x` or at `y`, or a segment between `y1` and `y2` at each
 * `x`. A mark that names a category belongs after the marks with the data,
 * because they decide the order of the names.
 *
 * @example
 * ```ts
 * import { Bar, Chart, Label, Rule } from '@wevm/sanguine'
 *
 * const data = [
 *   { month: 'Jan', revenue: 41200 },
 *   { month: 'Feb', revenue: 38900 },
 * ]
 * const marks = [
 *   Bar.create({ x: 'month', y: 'revenue' }),
 *   Rule.create({ label: Label.note('Goal'), y: 40000 }),
 * ]
 *
 * Chart.toSvg({ data, marks })
 * // '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="384" …'
 * ```
 *
 * @param options - The places of the lines, and how they look.
 * @returns A mark for `marks` of a chart.
 */
export function create(options: create.Options): Mark.Mark {
  return (scene) => {
    // The first mark names the chart, and a rule names only a chart of its own.
    scene.kind ??= scene.marks[1] ? 'Chart' : 'Rule chart'
    const [spots, across, down] = Spots.read(scene, options)
    return () => {
      for (const spot of spots) draw(scene, spot, across, down, options)
    }
  }
}

export declare namespace create {
  type Options = Omit<Spots.Options, 'x' | 'y'> & {
    /**
     * Moves a rule on a name to the start or to the end of its band.
     * @default 'middle'
     */
    readonly align?: 'end' | 'middle' | 'start' | undefined
    /**
     * The length of a short line across each end in pixels, as in an error bar.
     * @default 0
     */
    readonly cap?: number | undefined
    /** The color of the line. Without it, the theme sets it. */
    readonly fill?: Theme.Paint | undefined
    /**
     * Whether `y` holds the number of the rule. Without it, the channels
     * decide.
     */
    readonly isUpright?: boolean | undefined
    /** Writes words beside each rule, such as `Label.note('Goal')`. */
    readonly label?:
      | ((scene: Scene.Scene, line: Line, values: Axis.Track) => void)
      | undefined
    /**
     * The paint apart from the color, such as `Look.create({ dash: false })`.
     * Without it, the theme decides.
     */
    readonly look?: Look.Look | undefined
    /** The place on the axis `x`. Without it, the line is level. */
    readonly x?: Spots.Channel | undefined
    /** The place on the axis `y`. Without it, the line is upright. */
    readonly y?: Spots.Channel | undefined
  }
}

/** The two ends of a line in pixels. */
type Ends = readonly [x1: number, y1: number, x2: number, y2: number]

/** Draws one rule with its label, when the plot shows a part of it. */
function draw(
  scene: Scene.Scene,
  spot: Spots.Spot,
  across: Axis.Track,
  down: Axis.Track,
  options: create.Options,
): void {
  const { row, x, y } = spot
  const {
    plot: [left, top, wide, high],
  } = scene
  const { align, label } = options
  const [x1, x2] = placeOf(across, x, left, wide, align)
  const [y1, y2] = placeOf(down, y, top, high, align)
  const isFull = !Number.isFinite(x[0]) || !Number.isFinite(y[0])
  const isLevel = !Number.isFinite(x[0]) || (y[0] === y[1] && x[0] !== x[1])
  if (isFull && !holds(scene, [x1, y1])) return
  const line: Ends = [x1, y1, x2, y2]
  const shown = isFull ? line : clip(line, scene.plot)
  if (!shown) return
  drawLine(scene, shown, isFull, isLevel, options)
  const { isUpright = options.x1 === undefined || options.y1 !== undefined } =
    options
  const values = isUpright ? down : across
  const value = isUpright ? y[0] : x[0]
  const isNumber = Number.isFinite(value) && !values.scale.isBand
  const [a, b, c, d] = shown
  label?.(
    scene,
    {
      isLevel,
      row,
      value: isNumber ? value : undefined,
      x1: a,
      x2: c,
      y1: b,
      y2: d,
    },
    values,
  )
}

/** Returns the pixels of two ends. A rule on a name can leave its middle. */
function placeOf(
  track: Axis.Track,
  pair: Scene.Pair,
  start: number,
  length: number,
  align: create.Options['align'],
): Scene.Pair {
  const shift = pair[0] === pair[1] ? shiftOf(track, align) : 0
  const [from, to] = Spots.pixelsOf(track, pair, start, length)
  return [from + shift, to + shift]
}

/**
 * Returns the pixels between the middle of a name and the start or the end of
 * its band.
 */
function shiftOf(track: Axis.Track, align: create.Options['align']): number {
  // A name on an axis with lines alone is a point, and has no band.
  if (!align || align === 'middle' || !track.scale.isBand || track.pad) return 0
  const half = (Track.px(track, 1) - Track.px(track, 0)) / 2
  return align === 'start' ? -half : half
}

/** Draws a line, and a short line across each end of a range. */
function drawLine(
  scene: Scene.Scene,
  line: Ends,
  isFull: boolean,
  isLevel: boolean,
  options: create.Options,
): void {
  const { shapes, theme } = scene
  const { cap = 0, fill, look = scene.look } = options
  const { dash = [4, 3], width = 1.5 } = theme.sizes?.rule ?? {}
  // A line across the plot is a dash. The range of a value needs the strongest
  // color.
  const isRule = isFull && !look?.isSolid
  const paint = fill ?? (isRule || cap ? theme.label : theme.quiet)
  const own: Look.Dash | undefined = isRule ? dash : undefined
  const style = look?.rule(scene, paint, width, own) ?? {
    'stroke-width': width,
    'stroke-dasharray': own?.map(Numbers.px).join(' '),
    stroke: paint,
  }
  const add = (x1: number, y1: number, x2: number, y2: number) => {
    shapes.push(['line', { x1, y1, x2, y2, ...style }])
  }
  add(...line)
  if (!cap || isFull) return
  const [x1, y1, x2, y2] = line
  const [dx, dy] = isLevel ? [0, cap / 2] : [cap / 2, 0]
  add(x1 - dx, y1 - dy, x1 + dx, y1 + dy)
  add(x2 - dx, y2 - dy, x2 + dx, y2 + dy)
}

/**
 * Returns the part of a segment inside the plot, or nothing. See Liang and
 * Barsky, 1984.
 */
function clip(line: Ends, plot: Scene.Rect): Ends | undefined {
  const [x1, y1, x2, y2] = line
  const [left, top, wide, high] = plot
  const [dx, dy] = [x2 - x1, y2 - y1]
  let [first, last] = [0, 1]
  const edges = [
    [-dx, x1 - left],
    [dx, left + wide - x1],
    [-dy, y1 - top],
    [dy, top + high - y1],
  ] as const
  for (const [way, room] of edges) {
    if (way === 0) {
      if (room < -0.01) return undefined
    } else if (way < 0) first = Math.max(first, room / way)
    else last = Math.min(last, room / way)
  }
  return first <= last
    ? [x1 + dx * first, y1 + dy * first, x1 + dx * last, y1 + dy * last]
    : undefined
}

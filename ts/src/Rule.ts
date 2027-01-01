/** @module Lines across the plot, and segments between two values. */
import type * as Axis from './Axis.js'
import type * as Chart from './Chart.js'
import type * as Look from './Look.js'
import type * as Mark from './Mark.js'
import type * as Scene from './Scene.js'
import type * as Theme from './Theme.js'
import * as Numbers from './internal/numbers.js'
import * as Spots from './internal/spots.js'
import * as Track_ from './internal/track.js'

/** One rule with its place in pixels. */
export type Line = {
  readonly isLevel: boolean
  readonly row: Chart.Row
  /** The number that the rule marks. */
  readonly value: number | undefined
  readonly x1: number
  readonly x2: number
  readonly y1: number
  readonly y2: number
}

/**
 * Draws a line at `x` or at `y`, or a segment between `y1` and `y2` at each
 * `x`. A mark that names a category belongs after the marks with the data,
 * because they decide the order of the names.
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
     * Moves a rule on a name to the start or to the end of its band. @default
     * 'middle'
     */
    readonly align?: 'end' | 'middle' | 'start' | undefined
    /**
     * The length of a short line across each end in pixels, as in an error bar.
     */
    readonly cap?: number | undefined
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
    readonly look?: Look.Look | undefined
    readonly x?: Spots.Channel | undefined
    readonly y?: Spots.Channel | undefined
  }
}

/**
 * Returns the pixels between the middle of a name and the start or the end of
 * its band.
 */
function shiftOf(track: Axis.Track, align: create.Options['align']): number {
  // A name on an axis with lines alone is a point, and has no band.
  if (!align || align === 'middle' || !track.scale.isBand || track.pad) return 0
  const half = (Track_.px(track, 1) - Track_.px(track, 0)) / 2
  return align === 'start' ? -half : half
}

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
    shapes,
    theme,
  } = scene
  const { align, cap = 0, fill, label, look = scene.look } = options
  const place = (
    track: Axis.Track,
    pair: Scene.Pair,
    start: number,
    length: number,
  ): Scene.Pair => {
    const shift = pair[0] === pair[1] ? shiftOf(track, align) : 0
    const [from, to] = Spots.pixelsOf(track, pair, start, length)
    return [from + shift, to + shift]
  }
  const [x1, x2] = place(across, x, left, wide)
  const [y1, y2] = place(down, y, top, high)
  const isFull = !Number.isFinite(x[0]) || !Number.isFinite(y[0])
  const isLevel = !Number.isFinite(x[0]) || (y[0] === y[1] && x[0] !== x[1])
  const isInside =
    x1 >= left - 0.01 &&
    x1 <= left + wide + 0.01 &&
    y1 >= top - 0.01 &&
    y1 <= top + high + 0.01
  const kept = isFull
    ? isInside && [x1, y1, x2, y2]
    : clip([x1, y1, x2, y2], scene.plot)
  if (!kept) return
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
    const line: Scene.Shape = ['line', { x1, y1, x2, y2, ...style }]
    shapes.push(line)
  }
  const [a, b, c, d] = kept as readonly [number, number, number, number]
  add(a, b, c, d)
  if (cap && !isFull)
    for (const [x, y] of [
      [a, b],
      [c, d],
    ] as const)
      if (isLevel) add(x, y - cap / 2, x, y + cap / 2)
      else add(x - cap / 2, y, x + cap / 2, y)
  const { isUpright = options.x1 === undefined || options.y1 !== undefined } =
    options
  const values = isUpright ? down : across
  const value = isUpright ? y[0] : x[0]
  const isNumber = Number.isFinite(value) && !values.scale.isBand
  const line = { isLevel, row, value: isNumber ? value : undefined }
  label?.(scene, { ...line, x1: a, x2: c, y1: b, y2: d }, values)
}

/** Cuts a segment at the edges of the plot. See Liang and Barsky, 1984. */
function clip(
  line: readonly number[],
  plot: Scene.Scene['plot'],
): readonly number[] | false {
  const [x1, y1, x2, y2] = line
  const [left, top, wide, high] = plot
  const [dx, dy] = [x2! - x1!, y2! - y1!]
  let [first, last] = [0, 1]
  const edges = [
    [-dx, x1! - left],
    [dx, left + wide - x1!],
    [-dy, y1! - top],
    [dy, top + high - y1!],
  ] as const
  for (const [way, room] of edges) {
    if (way === 0) {
      if (room < -0.01) return false
      continue
    }
    if (way < 0) first = Math.max(first, room / way)
    else last = Math.min(last, room / way)
  }
  return (
    first <= last && [
      x1! + dx * first,
      y1! + dy * first,
      x1! + dx * last,
      y1! + dy * last,
    ]
  )
}

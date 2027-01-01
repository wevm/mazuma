/**
 * @module What lines and areas share: their values, the gaps between them, and
 * their points.
 */
import type * as Axis from '../Axis.js'
import type * as Curve from '../Curve.js'
import type * as Label from '../Label.js'
import * as Marker from '../Marker.js'
import * as Scale from '../Scale.js'
import type * as Scene from '../Scene.js'
import type * as Stack from '../Stack.js'
import type * as Theme from '../Theme.js'
import { ends, free } from './ends.js'
import * as Entries from './entries.js'
import { markerOf } from './marker.js'
import * as Numbers from './numbers.js'
import { fade } from './paint.js'
import type { Point } from './path.js'
import { holds } from './scene.js'
import * as Track from './track.js'

/** The options of lines and of areas. */
export type Options = Entries.Options & {
  /**
   * Whether a line joins the points on both sides of a missing value.
   * @default false
   */
  readonly connect?: boolean | undefined
  /** The way from point to point. @default Curve.monotone */
  readonly curve?: Curve.Curve | undefined
  /**
   * Writes the values beside the points, such as `Label.create()`. Without it,
   * the points have no words.
   */
  readonly label?: Label.Label | undefined
  /**
   * `true` marks each point, and `false` none. Without it, the last point of a
   * line has a mark.
   */
  readonly points?: boolean | undefined
  /**
   * How the parts of one position add up, such as `Stack.together`. Without it,
   * only the series of `fill` of an area add up.
   */
  readonly stack?: Stack.Stack | undefined
}

/**
 * The largest distance of a point from the chart. SVG readers use single
 * precision.
 */
const far = 5e5

/**
 * Reads the values of a mark. `isArea` states that a field in `fill` stacks
 * them, and it needs a stack in the options. The runs of its series are known
 * after every mark.
 */
export function read(
  scene: Scene.Scene,
  options: Options,
  isArea: boolean,
): readonly [source: Scene.Source, groupsOf: () => Scene.Groups] {
  const { connect, fill, stack } = options
  const source = Entries.read(scene, options, Scale.band, true)
  const [base, values, all] = source
  const mark = scene.sources.length
  const isStacked = stack && stack.holds(isArea && typeof fill === 'string')
  if (isStacked) for (const entry of all) entry.stack = stack.place(entry, mark)
  if (connect && isStacked) source[4] = all
  const known = (source[2] = all.filter(isKnown))
  source[3] = all.map(({ at }) => at)
  source[6] = all
  base.pad ??= scene.theme.sizes?.space?.inset ?? 5
  if (!isArea) {
    // A line needs no zero, so its values begin where they end.
    free(values, mark - 1)
    // A line draws the last end of a range alone, and a tooltip names both
    // ends.
    if (!isStacked)
      for (const entry of known)
        [entry.first, entry.from] = [entry.from, entry.to]
  }
  if (isStacked) stack.settle(scene, source)
  values.ends ??= ends
  base.inset ??= inset
  source.runsOf = () => groupsOf(all, connect)
  // A later step can replace the function, but it never removes it.
  return [source, () => source.runsOf!()]
}

/** Returns what a range shows of the runs. Without one, it is every run. */
export function shownOf(
  scene: Scene.Scene,
  source: Scene.Source,
  all: Scene.Runs,
  options: Options,
  curve: Curve.Curve,
): Scene.Shown {
  const { label } = options
  return (
    scene.trim?.(
      source,
      all,
      curve,
      (run) => pointsOf(scene, source, run),
      !!label,
    ) ?? [all, all, curve]
  )
}

/** Places the ends of a run, and keeps each one for the reader of the chart. */
export function pointsOf(
  scene: Scene.Scene,
  source: Scene.Source,
  run: readonly Scene.Entry[],
): readonly Point[] {
  return run.map((entry) => {
    const point = pointOf(scene, source, entry, true)
    entry.box = [...point, 0, 0]
    return point
  })
}

/**
 * Returns the place of one end of a value. The base of an area stops at the
 * edge of the plot.
 */
export function pointOf(
  scene: Scene.Scene,
  source: Scene.Source,
  entry: Scene.Entry,
  isEnd: boolean,
): Point {
  const { isLevel } = scene
  const [base, values] = source
  const { from, isRange, to } = entry
  const start = isRange ? from : Numbers.clamp(from, values.lo, values.hi)
  const at = Numbers.clamp(Track.px(base, entry.at), -far, far)
  const value = Numbers.clamp(Track.px(values, isEnd ? to : start), -far, far)
  return isLevel ? [value, at] : [at, value]
}

/**
 * Adds a path. A nested document cuts what lies outside the plot, and it needs
 * no identifier. `runs` holds the values behind the path, also the ones that a
 * range hides.
 */
export function addPath(
  scene: Scene.Scene,
  isWhole: boolean,
  d: string,
  style: Scene.Attributes,
  runs: Scene.Runs,
): void {
  const { plot, shapes } = scene
  const [x, y, width, height] = scene.window?.(style) ?? plot
  const path: Scene.Shape = ['path', { d, ...style }]
  const viewBox = [x, y, width, height].map(Numbers.px).join(' ')
  const shape: Scene.Shape = isWhole
    ? path
    : ['svg', { x, y, width, height, viewBox }, [path]]
  shape[4] = runs.flat()
  if (d) shapes.push(shape)
}

/** Returns the series of a run. */
export function seriesOf(scene: Scene.Scene, series: number): Scene.Series {
  // The values add their series when a mark reads them.
  return scene.series[series]!
}

/**
 * Returns the attributes of the inside of an area. `isStacked` states that
 * another area lies on it.
 */
export function bodyOf(
  scene: Scene.Scene,
  options: Options,
  series: number,
  isStacked: boolean,
): Scene.Attributes {
  const { look = scene.look } = options
  const { fill } = seriesOf(scene, series)
  if (look) return look.area(scene, series, isStacked)
  return isStacked
    ? { 'stroke-width': 1, stroke: scene.theme.background, fill }
    : { fill: fade(fill, 0.16) }
}

/**
 * Returns the attributes of a line with its points, or of the edge of an area.
 */
export function penOf(
  scene: Scene.Scene,
  options: Options,
  series: number,
  points?: readonly Point[],
): Scene.Attributes {
  const { look = scene.look } = options
  const { fill } = seriesOf(scene, series)
  if (look) return look.line(scene, fill, points)
  return {
    'stroke-width': 2,
    stroke: fill,
    fill: 'none',
    'stroke-linejoin': 'round',
    'stroke-linecap': 'round',
  }
}

/**
 * Returns the attributes of a point. An edge in the color of the card separates
 * it from its line.
 */
export function dotOf(
  scene: Scene.Scene,
  options: Options,
  fill: Theme.Paint,
  diameter: number,
): Scene.Attributes {
  const { look = scene.look } = options
  const edge =
    diameter < 5 ? {} : { 'stroke-width': 1, stroke: scene.theme.background }
  return look?.dot(scene, fill, diameter) ?? { ...edge, fill }
}

/**
 * Marks the points of a series. Each one is a run of its own, or only the last
 * one has a mark. `all` holds the runs before a range cut them.
 */
export function addPoints(
  scene: Scene.Scene,
  options: Options,
  series: number,
  runs: Scene.Runs,
  isArea: boolean,
  all = runs,
): void {
  const { points: shown } = options
  const { shapes, theme } = scene
  const { fill, hue = series } = seriesOf(scene, series)
  const { size = 8 } = theme.sizes?.dot ?? {}
  const mark = (
    entry: Scene.Entry,
    diameter: number,
    symbol = Marker.circle,
  ) => {
    const { box } = entry
    if (!box || !holds(scene, box.slice(0, 2))) return
    const [x, y] = box
    const shape = symbol(x, y, diameter, dotOf(scene, options, fill, diameter))
    shape[4] = [entry]
    shapes.push(shape)
  }
  // A lone point has no line, and a small dot keeps it visible.
  const lone = (theme.sizes?.line?.width ?? 2) * 2
  for (const [first, second] of runs) if (first && !second) mark(first, lone)
  if (shown === false || (isArea && !shown)) return
  const known = all.flat()
  for (const entry of shown ? known : known.slice(-1))
    mark(entry, shown ? size * 0.8 : size, markerOf(hue))
}

function isKnown(entry: Scene.Entry) {
  const { value } = entry
  return Number.isFinite(value)
}

function groupsOf(
  all: readonly Scene.Entry[],
  isJoined?: boolean,
): Scene.Groups {
  const groups = new Map<number, Scene.Entry[][]>()
  for (const entry of all) {
    const own = groups.get(entry.series) ?? [[]]
    groups.set(entry.series, own)
    if (isKnown(entry)) own.at(-1)?.push(entry)
    else if (!isJoined) own.push([])
  }
  return groups
}

/** Moves the ends of a base axis away from the edges of the plot. */
function inset(track: Axis.Track): void {
  const [from, to] = track.range
  const inset = Math.sign(to - from) * (track.pad ?? 0)
  if (Math.abs(to - from) - 1 >= Math.abs(inset) * 2)
    track.range = [from + inset, to - inset]
}

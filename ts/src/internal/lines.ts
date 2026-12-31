/** @module What lines and areas share: their values, the gaps between them, and their points. */
import * as Curves from '../curve.js'
import { band } from '../scales/band.js'
import type { Label } from '../label.js'
import type { Stack } from '../stack.js'
import { ends, free } from './ends.js'
import * as Entries from './entries.js'
import * as Numbers from './numbers.js'
import { circle, symbolOf } from './symbol.js'
import * as Track_ from './track.js'
import type { Attributes, Entry, Scene, Shape, Source, Track } from './types.js'

export type Options = Entries.Options & {
  /** Joins the points on both sides of a missing value. */
  readonly connect?: boolean | undefined
  /** The way from point to point. @default monotone */
  readonly curve?: Curves.Curve | undefined
  /** Writes words beside the points. The function `label` needs bars, so an app brings its own. */
  readonly label?: Label | undefined
  /** `true` marks each point, and `false` none. Without it, the last point of a line has a mark. */
  readonly points?: boolean | undefined
  /** How the parts of one position add up, such as `together`. */
  readonly stack?: Stack | undefined
}

/** The runs of each series. A gap in the data ends a run. */
export type Groups = ReadonlyMap<number, readonly (readonly Entry[])[]>

/** The largest distance of a point from the chart. SVG readers use single precision. */
const far = 5e5

/**
 * Reads the values of a mark. `isArea` states that a field in `fill` stacks them, and it needs a
 * stack in the options. The runs of its series are known after every mark.
 */
export function read(
  scene: Scene, options: Options, isArea: boolean,
): readonly [source: Source, groupsOf: () => Groups] {
  const { connect, fill, stack } = options
  const source = Entries.read(scene, options, band, true)
  const [base, values, all] = source
  const isStacked =
    stack?.name !== undefined || (isArea && typeof fill === 'string' && stack?.isStacked !== false)
  const mark = scene.sources.length
  if (isStacked)
    for (const entry of all) entry.stack = stack!.place(entry, mark)
  const known = all.filter(isKnown)
  source[2] = known
  source[3] = all.map(({ at }) => at)
  if (connect && isStacked) source[4] = all
  base.pad ??= scene.theme.sizes?.space?.inset ?? 5
  if (!isArea) {
    // A line needs no zero, so its values begin where they end.
    free(values, mark - 1)
    if (!isStacked) for (const entry of known) entry.from = entry.to
  }
  if (isStacked) stack!.settle(scene, source)
  values.ends ??= ends
  base.inset ??= inset
  return [source, () => groupsOf(all, !!connect)]
}

const isKnown = ({ value }: Entry) => Number.isFinite(value)

function groupsOf(all: readonly Entry[], isJoined: boolean): Groups {
  const groups = new Map<number, Entry[][]>()
  for (const entry of all) {
    const own = groups.get(entry.series) ?? [[]]
    groups.set(entry.series, own)
    if (isKnown(entry)) own.at(-1)!.push(entry)
    else if (!isJoined) own.push([])
  }
  return groups
}

/** Moves the ends of a base axis away from the edges of the plot. */
function inset(track: Track): void {
  const [from, to] = track.range
  const inset = Math.sign(to - from) * (track.pad ?? 0)
  if (Math.abs(to - from) - 1 >= Math.abs(inset) * 2) track.range = [from + inset, to - inset]
}

/** Places the ends of a run, and keeps each one for the reader of the chart. */
export const pointsOf = (scene: Scene, source: Source, run: readonly Entry[]): Curves.Point[] =>
  run.map((entry) => {
    const point = pointOf(scene, source, entry, true)
    entry.box = [...point, 0, 0]
    return point
  })

/** Returns the place of one end of a value. The base of an area stops at the edge of the plot. */
export function pointOf(
  { isLevel }: Scene, [base, values]: Source, entry: Entry, isEnd: boolean,
): Curves.Point {
  const { from, isRange, to } = entry
  const end = isEnd ? to : isRange ? from : Numbers.clamp(from, values.lo, values.hi)
  const [at, value] = [Track_.px(base, entry.at), Track_.px(values, end)].map((px) =>
    Numbers.clamp(px, -far, far),
  ) as [number, number]
  return isLevel ? [value, at] : [at, value]
}

/** Returns whether a point lies in the plot. */
export const holds = ({ plot }: Scene, point: Curves.Point): boolean =>
  point.every((at, i) => at >= plot[i]! - 0.01 && at <= plot[i]! + plot[i + 2]! + 0.01)

/** Adds a path. A nested document cuts what lies outside the plot, and it needs no identifier. */
export function addPath(scene: Scene, isWhole: boolean, d: string, style: Attributes): void {
  const { plot: [x, y, width, height], shapes } = scene
  const path: Shape = ['path', { d, ...style }]
  const viewBox = [x, y, width, height].map(Numbers.px).join(' ')
  if (d) shapes.push(isWhole ? path : ['svg', { x, y, width, height, viewBox }, [path]])
}

/** Returns the attributes of a line with its points, or of the edge of an area. */
export function penOf(
  scene: Scene, { look = scene.look }: Options, series: number, points?: readonly Curves.Point[],
): Attributes {
  const { fill } = scene.series[series]!
  if (look) return look.line(scene, fill, points)
  return {
    'stroke-width': 2, stroke: fill, fill: 'none', 'stroke-linejoin': 'round',
    'stroke-linecap': 'round',
  }
}

/** Marks the points of a series. Each one is a run of its own, or only the last one has a mark. */
export function addPoints(
  scene: Scene, options: Options, series: number, runs: readonly (readonly Entry[])[],
  isArea: boolean,
): void {
  const { look = scene.look, points: shown } = options
  const { series: all, shapes, theme } = scene
  const { fill, hue = series } = all[series]!
  const { size = 8 } = theme.sizes?.dot ?? {}
  const mark = ({ box }: Entry, diameter: number, symbol = circle) => {
    const point: Curves.Point = [box![0], box![1]]
    if (!holds(scene, point)) return
    const edge = diameter < 5 ? {} : { 'stroke-width': 1, stroke: theme.background }
    const style = look?.dot(scene, fill, diameter) ?? { ...edge, fill }
    shapes.push(symbol(...point, diameter, style))
  }
  // A lone point has no line, and a small dot keeps it visible.
  const lone = (theme.sizes?.line?.width ?? 2) * 2
  for (const run of runs) if (run[0] && !run[1]) mark(run[0], lone)
  if (shown === false || (isArea && !shown)) return
  const known = runs.flat()
  for (const entry of shown ? known : known.slice(-1))
    mark(entry, shown ? size * 0.8 : size, symbolOf(hue))
}

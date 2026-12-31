/** @module Lines through the values of each series. */
import type { Mark } from '../chart.js'
import * as Curves from '../curve.js'
import * as Entries from '../internal/entries.js'
import * as Numbers from '../internal/numbers.js'
import { entriesOf, type Entry, type Scene, type Shape } from '../internal/scene.js'
import { circle, symbolOf } from '../internal/symbol.js'
import * as Track from '../internal/track.js'
import { stepsOf, widen } from '../internal/values.js'
import { band } from '../scales/band.js'

export declare namespace line {
  type Options = Entries.Options & {
    /** The way from point to point. @default monotone */
    readonly curve?: Curves.Curve | undefined
    /** `true` marks each point, and `false` none. Without it, the last point has a mark. */
    readonly points?: boolean | undefined
  }
}

/** The largest distance of a point from the chart. SVG readers use single precision. */
const far = 5e5

/** Draws one line for each series. A missing value breaks it. */
export const line =
  (options: line.Options): Mark =>
  (scene) => {
    scene.kind ??= 'Line'
    const known = scene.series.length
    const source = Entries.read(scene, options, band, true)
    const isKnown = ({ value }: Entry) => Number.isFinite(value)
    const { base, values } = source
    /** The runs of each series. A gap in the data ends a run. */
    const runs: Entry[][][] = []
    for (const entry of source.entries) {
      const { series } = entry
      // A series that a bar began keeps its box in the legend.
      if (series >= known) scene.series[series]!.symbol = symbolOf(series)
      const own = (runs[series] ??= [[]])
      if (isKnown(entry)) own.at(-1)!.push(entry)
      else own.push([])
    }
    source.positions = source.entries.map(({ at }) => at)
    source.entries = source.entries.filter(isKnown)
    base.pad ??= 5
    values.extend = () => {
      // A wide axis has more steps, except below bars.
      if (scene.direction && base.pad) values.ticks ??= stepsOf(scene.width)
      const ends = entriesOf(scene).map(({ to }) => to)
      // Bars start at zero.
      if (!base.pad) ends.push(0)
      const [lo, hi] = Track.rangeOf(ends)
      // Zero costs little space when the values reach far past it, and it makes sizes comparable.
      if (lo > 0 && lo <= hi * 0.4) return widen([0, hi])
      return widen(hi < 0 && hi >= lo * 0.4 ? [lo, 0] : [lo, hi])
    }
    base.inset = () => {
      const [from, to] = base.range
      const inset = Math.sign(to - from) * (base.pad ?? 0)
      if (Math.abs(to - from) - 1 >= Math.abs(inset) * 2) base.range = [from + inset, to - inset]
    }
    return () => {
      for (const entry of source.entries) {
        const [at, value] = [Track.px(base, entry.at), Track.px(values, entry.to)].map((px) =>
          Numbers.clamp(px, -far, far),
        ) as [number, number]
        entry.box = scene.direction ? [value, at, 0, 0] : [at, value, 0, 0]
      }
      for (const [series, own] of runs.entries()) {
        const points = own?.map((run) => run.map((entry) => entry.box!.slice(0, 2)))
        if (points) drawSeries(scene, series, points as never, options, !!scene.direction)
      }
    }
  }

/** Returns whether a point lies in the plot. */
const holds = ({ plot }: Scene, point: Curves.Point) =>
  point.every((at, i) => at >= plot[i]! - 0.01 && at <= plot[i]! + plot[i + 2]! + 0.01)

function drawSeries(
  scene: Scene, series: number, runs: readonly (readonly Curves.Point[])[], options: line.Options,
  isUpright: boolean,
): void {
  const { curve = Curves.monotone, points: shown } = options
  const { plot, shapes, theme } = scene
  const paint = scene.series[series]!.fill
  const points = runs.flat()
  const d = runs.map((run) => (run[1] ? curve(run, isUpright) : '')).join('')
  if (d) {
    const path: Shape = ['path', {
      d, 'stroke-width': 2, stroke: paint, fill: 'none', 'stroke-linejoin': 'round',
      'stroke-linecap': 'round',
    }]
    const [x, y, width, height] = plot
    const viewBox = plot.map(Numbers.px).join(' ')
    // A nested document cuts what lies outside the plot, and it needs no identifier.
    const isWhole = points.every((point) => holds(scene, point))
    shapes.push(isWhole ? path : ['svg', { x, y, width, height, viewBox }, path])
  }
  const mark = (point: Curves.Point, diameter: number, symbol = circle) => {
    if (!holds(scene, point)) return
    const edge = diameter < 5 ? {} : { 'stroke-width': 1, stroke: theme.background }
    shapes.push(symbol(...point, diameter, { ...edge, fill: paint }))
  }
  // A lone point has no line, and a small dot keeps it visible.
  for (const run of runs) if (run[0] && !run[1]) mark(run[0], 4)
  if (shown === false) return
  for (const point of shown ? points : points.slice(-1))
    mark(point, shown ? 6.4 : 8, symbolOf(series))
}

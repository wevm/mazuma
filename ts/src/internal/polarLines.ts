/** @module Draws lines and areas around a circle. */
import * as Axes from '../Axes.js'
import * as Curve from '../Curve.js'
import type * as Mark from '../Mark.js'
import type * as PolarLine from '../PolarLine.js'
import type * as Scene from '../Scene.js'
import * as Around from './around.js'
import * as Circle from './circle.js'
import * as Lines from './lines.js'
import { markerOf } from './marker.js'
import type { Point } from './path.js'
import * as Round from './round.js'
import * as Wheel from './wheel.js'

/** The most values of a line that show a point each. */
const pointsMax = 24

/** The two edges of a run. A line has only the outer one. */
type Edges = { readonly low: readonly Point[]; readonly top: readonly Point[] }

/** Draws the lines and the areas of a mark, one loop for each series. */
export function loops(
  options: PolarLine.create.Options,
  isArea: boolean,
  hasEdge = true,
): Mark.Mark {
  return (scene) => {
    if (!scene.polar) Object.assign(scene, Axes.polar())
    const disc = Round.open(scene)
    const [source, groupsOf] = Lines.read(scene, options, isArea)
    if (options.format) disc.formats.set(source, options.format)
    return () => {
      // The frame of polar axes sets it before the drawing.
      const wheel = disc.wheel!
      const isStacked = source[2].some(
        ({ from, stack }) => stack !== undefined && !!from,
      )
      for (const [series, whole] of groupsOf()) {
        const runs = whole.filter(([first]) => first)
        if (!runs[0]) continue
        const edges = runs.map((run) => edgesOf(wheel, run))
        const values = runs.flat()
        const add = (d: string, style: Scene.Attributes) =>
          scene.shapes.push([
            'path',
            { d, ...style },
            undefined,
            undefined,
            values,
          ])
        // A loop without a gap returns to its first point.
        const isClosed = Wheel.isWhole(wheel) && !whole[1]
        if (isArea)
          add(
            edges.map((edge) => fill(edge, isClosed)).join(''),
            Lines.bodyOf(scene, options, series, isStacked),
          )
        if (hasEdge) {
          const end = isClosed ? 'Z' : ''
          // The edge of an area has one color, and a gradient crosses the box
          // of a line.
          const box = isArea ? undefined : edges.flatMap(({ top }) => top)
          add(
            edges.map(({ top }) => Curve.straight(top) + end).join(''),
            Lines.penOf(scene, options, series, box),
          )
        }
        if (options.points ?? values.length <= pointsMax)
          addPoints(scene, options, series, values)
      }
      Around.answer(scene)
    }
  }
}

/** Places the edges of a run, and keeps the outer one for the reader. */
function edgesOf(wheel: Wheel.Wheel, run: readonly Scene.Entry[]): Edges {
  const { angle, center, radius } = wheel
  const pointOf = (at: number, value: number) =>
    Circle.polar(
      center,
      Wheel.placeOf(wheel, radius, value),
      Wheel.placeOf(wheel, angle, at),
    )
  const top = run.map((entry) => {
    const point = pointOf(entry.at, entry.to)
    entry.box = [...point, 0, 0]
    return point
  })
  return { low: run.map(({ at, from }) => pointOf(at, from)), top }
}

/** Returns the outline of an area between its two edges. */
function fill(edges: Edges, isClosed: boolean): string {
  const { low, top } = edges
  const there = Curve.straight(top)
  // The inner edge turns the other way, so that the middle of a loop stays
  // open.
  const back = Curve.straight([...low].reverse())
  if (!isClosed) return `${there}${back.replace('M', 'L')}Z`
  const [first] = low
  const isPoint = low.every(([x, y]) => x === first?.[0] && y === first[1])
  return isPoint ? `${there}Z` : `${there}Z${back}Z`
}

/** Marks each value of a series. */
function addPoints(
  scene: Scene.Scene,
  options: PolarLine.create.Options,
  series: number,
  values: readonly Scene.Entry[],
): void {
  const { shapes, theme } = scene
  const { fill, hue = series } = Lines.seriesOf(scene, series)
  const diameter = (theme.sizes?.dot?.size ?? 8) * 0.8
  for (const entry of values) {
    if (!entry.box) continue
    const [x, y] = entry.box
    const style = Lines.dotOf(scene, options, fill, diameter)
    const dot = markerOf(hue)(x, y, diameter, style)
    dot[4] = [entry]
    entry.dot = shapes.push(dot)
  }
}

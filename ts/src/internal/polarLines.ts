/** @module Draws lines and areas around a circle. */
import * as Curve from '../Curve.js'
import type * as Mark from '../Mark.js'
import type * as PolarLine from '../PolarLine.js'
import type * as Scene from '../Scene.js'
import * as Around from './around.js'
import * as Circle from './circle.js'
import * as Lines from './lines.js'
import { markerOf } from './marker.js'
import { fade } from './paint.js'
import type { Point } from './path.js'
import * as Round from './round.js'
import * as Wheel from './wheel.js'

/** The most values of a line that show a point each. */
const pointsMax = 24

/** Draws the lines and the areas of a mark, one loop for each series. */
export function loops(
  options: PolarLine.create.Options,
  isArea: boolean,
  hasEdge = true,
): Mark.Mark {
  return (scene) => {
    const disc = Round.open(scene)
    const [source, groupsOf] = Lines.read(scene, options, isArea)
    if (options.format) disc.formats.set(source, options.format)
    return () => {
      const { look = scene.look, points: shown } = options
      const {
        series: all,
        shapes,
        theme: { background, sizes },
      } = scene
      const wheel = disc.wheel!
      const pointOf = (
        { at, from, to }: Scene.Entry,
        isEnd: boolean,
      ): Point => {
        const far = Wheel.placeOf(wheel, wheel.radius, isEnd ? to : from)
        return Circle.polar(
          wheel.center,
          far,
          Wheel.placeOf(wheel, wheel.angle, at),
        )
      }
      const isStacked = source[2].some(
        ({ from, stack }) => stack !== undefined && from,
      )
      for (const [series, raw] of groupsOf()) {
        const runs = raw.filter(([first]) => first)
        if (!runs[0]) continue
        // A loop without a gap returns to its first point.
        const end = Wheel.isWhole(wheel) && !raw[1] ? 'Z' : ''
        const tops = runs.map((run) =>
          run.map((entry) => {
            const point = pointOf(entry, true)
            entry.box = [...point, 0, 0]
            return point
          }),
        )
        const { fill, hue = series } = all[series]!
        const values = runs.flat()
        const add = (d: string, style: Scene.Attributes) =>
          shapes.push(['path', { d, ...style }, undefined, undefined, values])
        if (isArea) {
          const inside = tops.map((run, i) => {
            const lows = runs[i]!.map((entry) =>
              pointOf(entry, false),
            ).reverse()
            const isPoint = lows.every(
              ([x, y]) => x === lows[0]![0] && y === lows[0]![1],
            )
            // The base of a loop turns the other way, so that the middle stays
            // open.
            const back = Curve.straight(lows)
            if (end)
              return `${Curve.straight(run)}Z${isPoint ? '' : `${back}Z`}`
            return `${Curve.straight(run)}${back.replace('M', 'L')}Z`
          })
          const plain = isStacked
            ? { 'stroke-width': 1, stroke: background, fill }
            : { fill: fade(fill, 0.16) }
          const style = look?.area(scene, series, isStacked) ?? plain
          add(inside.join(''), style)
        }
        if (hasEdge) {
          const d = tops.map((run) => Curve.straight(run) + end).join('')
          // The edge of an area has one color, and a gradient crosses the box
          // of a line.
          const box = isArea ? undefined : tops.flat()
          add(d, Lines.penOf(scene, options, series, box))
        }
        if (shown ?? values.length <= pointsMax)
          for (const entry of values) {
            const [x, y] = entry.box!
            const diameter = (sizes?.dot?.size ?? 8) * 0.8
            const edge =
              diameter < 5 ? {} : { 'stroke-width': 1, stroke: background }
            const style = look?.dot(scene, fill, diameter) ?? { ...edge, fill }
            const dot = markerOf(hue)(x, y, diameter, style)
            dot[4] = [entry]
            entry.dot = shapes.push(dot)
          }
      }
      Around.answer(scene)
    }
  }
}

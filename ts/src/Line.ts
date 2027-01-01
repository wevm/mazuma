/** @module Lines through the values of each series. */
import * as Curve from './Curve.js'
import type * as Mark from './Mark.js'
import * as Lines from './internal/lines.js'
import { markerOf } from './internal/marker.js'
import { holds } from './internal/scene.js'
import { upright } from './internal/upright.js'

/**
 * Draws one line for each series. A missing value breaks it.
 *
 * @example
 * ```ts
 * import { Chart, Line } from '@wevm/sanguine'
 *
 * const data = [
 *   { month: 'Jan', signups: 118, visits: 1204 },
 *   { month: 'Feb', signups: 162, visits: 1377 },
 *   { month: 'Mar', signups: 149, visits: 1291 },
 * ]
 * const marks = [Line.create({ x: 'month', y: ['visits', 'signups'] })]
 *
 * Chart.toSvg({ data, marks })
 * // '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="384" …'
 * ```
 *
 * @param options - The fields of the two axes, and how the line looks.
 * @returns A mark for `marks` of a chart.
 */
export function create(options: create.Options): Mark.Mark {
  return (scene) => {
    const { curve = Curve.monotone } = options
    scene.frame ??= upright
    scene.kind ??= 'Line chart'
    const known = scene.series.length
    const [source, groupsOf] = Lines.read(scene, options, false)
    // A series that another mark began keeps its box in the legend.
    for (const [i, series] of scene.series.entries())
      if (i >= known) series.symbol ??= markerOf(i)
    const writeLabels = options.label?.(scene, source)
    return () => {
      for (const [series, whole] of groupsOf()) {
        const [runs, all, draw] = Lines.shownOf(
          scene,
          source,
          whole,
          options,
          curve,
        )
        const points = runs.map((run) => Lines.pointsOf(scene, source, run))
        const isWhole = points.flat().every((point) => holds(scene, point))
        const long = points.filter((run) => run[1])
        const d = long.map((run) => draw(run, !!scene.isLevel)).join('')
        const ends = long.flatMap(
          (run) => draw.ends?.(run, !!scene.isLevel) ?? run,
        )
        // A gradient adds an element to the picture, so a series without a line
        // asks for none.
        if (d)
          Lines.addPath(
            scene,
            isWhole,
            d,
            Lines.penOf(scene, options, series, ends),
            all,
          )
        Lines.addPoints(scene, options, series, runs, false, all)
        writeLabels?.(all.flat())
      }
    }
  }
}

export declare namespace create {
  type Options = Lines.Options
}

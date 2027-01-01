/** @module Areas between a line and its base. */
import * as Curve from './Curve.js'
import type * as Mark from './Mark.js'
import * as Stack from './Stack.js'
import * as Lines from './internal/lines.js'
import type { Point } from './internal/path.js'
import { holds, outerOf } from './internal/scene.js'
import { upright } from './internal/upright.js'

/**
 * Fills the space below the values of each series, or between two fields. The
 * series of a field in `fill` stack.
 *
 * @example
 * ```ts
 * import { Area, Chart } from '@wevm/sanguine'
 *
 * const data = [
 *   { month: 'Jan', visits: 1204 },
 *   { month: 'Feb', visits: 1377 },
 *   { month: 'Mar', visits: 1291 },
 * ]
 * const marks = [Area.create({ x: 'month', y: 'visits' })]
 *
 * Chart.toSvg({ data, marks })
 * // '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="384" …'
 * ```
 *
 * @param options - The fields of the two axes, and how the area looks.
 * @returns A mark for `marks` of a chart.
 */
export function create(options: create.Options): Mark.Mark {
  return (scene) => {
    const { curve = Curve.monotone, label, stack = Stack.create() } = options
    const own = { ...options, stack }
    scene.frame ??= upright
    scene.kind ??= 'Area chart'
    const [source, groupsOf] = Lines.read(scene, own, true)
    const writeLabels = label?.(scene, source)
    return () => {
      const [, , entries] = source
      const isOuter = outerOf(scene)
      const isStacked = entries.some(
        (entry) => entry.stack !== undefined && (entry.from || !isOuter(entry)),
      )
      for (const [series, whole] of groupsOf()) {
        const [runs, all, way] = Lines.shownOf(scene, source, whole, own, curve)
        const draw = (run: readonly Point[], own = way) =>
          run[1] ? own(run, !!scene.isLevel) : ''
        const edges = runs.map((run) => ({
          low: run.map((entry) => Lines.pointOf(scene, source, entry, false)),
          top: Lines.pointsOf(scene, source, run),
        }))
        const isWhole = edges.every(({ low, top }) =>
          [...low, ...top].every((point) => holds(scene, point)),
        )
        const add = (d: string, style = Lines.penOf(scene, own, series)) =>
          Lines.addPath(scene, isWhole, d, style, all)
        const inside = edges.map(({ low, top }) => {
          const there = draw(top)
          const back = draw([...low].reverse(), turn(way))
          return there && `${there}${back.replace('M', 'L')}Z`
        })
        // A paint with a server adds it to the picture, so an empty area asks
        // for none.
        const body = inside.join('')
        if (body) add(body, Lines.bodyOf(scene, own, series, isStacked))
        if (options.line ?? !isStacked) {
          if (runs.some(([first]) => first?.isRange))
            add(edges.map(({ low }) => draw(low)).join(''))
          add(edges.map(({ top }) => draw(top)).join(''))
        }
        Lines.addPoints(scene, own, series, runs, true, all)
        writeLabels?.(all.flat())
      }
    }
  }
}

export declare namespace create {
  type Options = Lines.Options & {
    /**
     * Whether the area has a line at its edge. Without it, only areas without a
     * stack have one.
     */
    readonly line?: boolean | undefined
  }
}

/**
 * Returns the curve of the way back. A step before a point is then a step after
 * it.
 */
function turn(curve: Curve.Curve): Curve.Curve {
  if (curve === Curve.stepAfter) return Curve.stepBefore
  return curve === Curve.stepBefore ? Curve.stepAfter : curve
}

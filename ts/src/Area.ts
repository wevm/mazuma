/** @module Areas between a line and its base. */
import * as Curve from './Curve.js'
import type * as Mark from './Mark.js'
import * as Stack from './Stack.js'
import * as Lines from './internal/lines.js'
import { fade } from './internal/paint.js'
import type { Point } from './internal/path.js'
import { holds, outerOf } from './internal/scene.js'
import { upright } from './internal/upright.js'

/** Fills the space below the values of each series, or between two fields. */
export function create(own: create.Options): Mark.Mark {
  return (scene) => {
    const options = { ...own, stack: own.stack ?? Stack.create() }
    const { curve = Curve.monotone, look = scene.look } = options
    scene.frame ??= upright
    scene.kind ??= 'Area chart'
    const [source, groupsOf] = Lines.read(scene, options, true)
    const writeLabels = options.label?.(scene, source)
    return () => {
      const {
        isLevel,
        series: known,
        theme: { background },
      } = scene
      const [, , entries] = source
      const isOuter = outerOf(scene)
      const isStacked = entries.some(
        (entry) => entry.stack !== undefined && (entry.from || !isOuter(entry)),
      )
      for (const [series, whole] of groupsOf()) {
        const [runs, all, way] = Lines.shownOf(
          scene,
          source,
          whole,
          options,
          curve,
        )
        const draw = (run: readonly Point[], own = way) =>
          run[1] ? own(run, !!isLevel) : ''
        const tops = runs.map((run) => Lines.pointsOf(scene, source, run))
        const lows = runs.map((run) =>
          run.map((entry) => Lines.pointOf(scene, source, entry, false)),
        )
        const inside = tops.map((run, i) => {
          const top = draw(run)
          const back = draw([...lows[i]!].reverse(), turn(way))
          return top && `${top}${back.replace('M', 'L')}Z`
        })
        const isWhole = [...tops, ...lows]
          .flat()
          .every((point) => holds(scene, point))
        const { fill } = known[series]!
        const plain = isStacked
          ? { 'stroke-width': 1, stroke: background, fill }
          : { fill: fade(fill, 0.16) }
        const add = (d: string, style = Lines.penOf(scene, options, series)) =>
          Lines.addPath(scene, isWhole, d, style, all)
        // A paint with a server adds it to the picture, so an empty area asks
        // for none.
        const body = inside.join('')
        if (body) add(body, look?.area(scene, series, isStacked) ?? plain)
        if (options.line ?? !isStacked) {
          if (runs.some(([first]) => first?.isRange))
            add(lows.map((run) => draw(run)).join(''))
          add(tops.map((run) => draw(run)).join(''))
        }
        Lines.addPoints(scene, options, series, runs, true, all)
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

/** @module Own shapes in place of the ones of a mark. */
import type { Mark } from './chart.js'
import { type Drawn, each } from './internal/drawn.js'
import type { Shape } from './internal/types.js'

/**
 * Draws the result of a function in place of each shape of a mark, such as
 * `shaped(bar(…), ({ x, y }) => ['circle', { cx: x, cy: y, r: 4 }])`. A shape without a result
 * stays. The library writes every text in a safe form. During a motion, the function runs for each
 * frame, and `motion` has the share of the way.
 */
export function shaped(
  mark: Mark,
  by: (drawn: Drawn) => Shape | readonly Shape[] | undefined,
): Mark {
  return each(
    mark,
    (drawn) => {
      const own = by(drawn)
      const shapes =
        own && typeof own[0] === 'string'
          ? [own as Shape]
          : (own as readonly Shape[])
      return shapes && ['g', {}, shapes]
    },
    true,
  )
}

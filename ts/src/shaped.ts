/** @module Own shapes in place of the ones of a mark. */
import type { Mark } from './chart.js'
import { type Drawn, each } from './internal/drawn.js'
import type { Shape } from './internal/types.js'

/**
 * Draws the result of a function in place of each shape of a mark, such as
 * `shaped(dot(…), ({ x, y }) => ['path', { d: \`M${x} ${y}v-16h12\`, stroke: '#30A46C' }])`. A shape
 * without a result stays. The library writes every text in a safe form.
 */
export const shaped = (mark: Mark, by: (drawn: Drawn) => Shape | readonly Shape[] | undefined): Mark =>
  each(mark, (drawn) => {
    const own = by(drawn)
    if (!own || typeof own[0] === 'string') return own as Shape | undefined
    return ['g', {}, own as readonly Shape[]]
  })

/** @module Values that grow to the right, beside an upright base axis. */
import { axes } from './axes.js'
import type { Axes } from './chart.js'

/**
 * Lets the values grow to the right, and puts the names on the left. It takes the place of `axes`,
 * as in `axes: level()`, and it takes the same options. `x` of each mark then holds the numbers.
 */
export const level = (options: axes.Options = {}, space?: axes.Space): Axes => ({
  ...axes(options, space),
  isLevel: true,
})

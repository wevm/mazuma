/** @module Words in the middle of a circle. */
import type * as Mark from './Mark.js'
import type * as Theme from './Theme.js'
import * as Circle from './internal/circle.js'
import * as Round from './internal/round.js'
import * as Text from './internal/text.js'

/**
 * Writes words in the middle of the circle of the first mark.
 *
 * @example
 * ```ts
 * import { Arc, Chart, Middle } from '@wevm/sanguine'
 *
 * const data = [
 *   { revenue: 41200, state: 'Reached' },
 *   { revenue: 22200, state: 'Open' },
 * ]
 * const marks = [
 *   Arc.create({ inner: 0.7, names: 'state', value: 'revenue' }),
 *   Middle.create('65%'),
 * ]
 *
 * Chart.toSvg({ data, marks })
 * // '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" …'
 * ```
 *
 * @param text - The words.
 * @param options - Their place and their color.
 * @returns A mark for `marks` of a chart.
 */
export function create(text: string, options: create.Options = {}): Mark.Mark {
  const { dx = 0, dy = 0, fill } = options
  return (scene) => {
    const disc = Round.open(scene)
    return () => {
      const {
        theme: { quiet, sizes },
      } = scene
      const type = sizes?.legend ?? [13, 18]
      const [[x, y]] = Circle.fit(disc.circle ?? {}, Round.areaOf(scene))
      const style = { 'text-anchor': 'middle', fill: fill ?? quiet }
      Text.write(scene, text, x + dx, y + dy + type[0] * 0.35, type, style)
    }
  }
}

export declare namespace create {
  type Options = {
    /** Moves the words to the right in pixels. @default 0 */
    readonly dx?: number | undefined
    /** Moves the words down in pixels. @default 0 */
    readonly dy?: number | undefined
    /** The color of the words. Without it, they are gray. */
    readonly fill?: Theme.Paint | undefined
  }
}

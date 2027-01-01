/** @module A pointer to one value of a gauge. */
import type * as Mark from './Mark.js'
import type * as Theme from './Theme.js'
import * as Circle from './internal/circle.js'
import * as Numbers from './internal/numbers.js'
import * as Round from './internal/round.js'

/**
 * Points from the center of a circle at a value. It takes the same `start` and
 * `end` as its gauge.
 *
 * @example
 * ```ts
 * import { Arc, Chart, Needle } from '@wevm/sanguine'
 *
 * const gauge = { end: 0, start: 180 }
 * const data = [
 *   { level: 'Low', share: 60 },
 *   { level: 'High', share: 40 },
 * ]
 * const marks = [
 *   Arc.create({ ...gauge, inner: 0.7, names: 'level', value: 'share' }),
 *   Needle.create({ ...gauge, value: 42 }),
 * ]
 *
 * Chart.toSvg({ data, marks })
 * // '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="210" …'
 * ```
 *
 * @param options - The value, its scale, and the circle.
 * @returns A mark for `marks` of a chart.
 */
export function create(options: create.Options): Mark.Mark {
  return (scene) => {
    const disc = Round.open(scene)
    const mark = disc.heights.length
    disc.heights.push(
      (width) => Math.min(width, 300) * Circle.flatness(options),
    )
    return () => {
      const { theme } = scene
      const {
        domain: [low, high] = [0, disc.total ?? 0],
        fill = theme.label,
        outer = 0.8,
        value,
      } = options
      const area = options.center ? scene.plot : Round.areaOf(scene)
      const [center, reach] = Circle.fit(options, area)
      const [start, end] = Circle.endsOf(options)
      const share = Numbers.clamp((value - low) / (high - low), 0, 1)
      const angle = start + (end - start) * share
      const tip = outer * reach
      const size = Math.min(5, tip)
      // A chart without a scale has no needle.
      if (!(high > low) || size <= 0) return
      // The needle is a drop from its center to its tip.
      const d = [
        Circle.write('M', Circle.polar(center, size, angle + 90)),
        Circle.arc(center, size, angle + 90, angle + 270),
        Circle.write('L', Circle.polar(center, tip, angle)),
        'Z',
      ].join('')
      const pen = { 'stroke-width': 2, stroke: theme.background }
      const item = { at: center, name: '', row: 0, series: -1, share, value }
      const slice = { center, end: angle, inner: 0, outer: tip, start: angle }
      Round.show(scene, mark, item, ['path', { d, ...pen, fill }], { slice })
    }
  }
}

export declare namespace create {
  type Options = Omit<Circle.Circle, 'outer'> & {
    /**
     * The values at the two ends. Without it, the scale goes from 0 to the sum
     * of the first pie.
     */
    readonly domain?: readonly [low: number, high: number] | undefined
    /** The color of the needle. Without it, it has the color of the text. */
    readonly fill?: Theme.Paint | undefined
    /**
     * The tip of the needle, as a share of the radius.
     * @default 0.8
     */
    readonly outer?: number | undefined
    /** The number that the needle shows. It stops at the ends of the scale. */
    readonly value: number
  }
}

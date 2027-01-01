/** @module How the parts of a stack add up. */
import type * as Scene from './Scene.js'

/**
 * The parts of a chart that share a stack at one position, in the order of the
 * marks.
 */
export type Pile = readonly Scene.Entry[]

/** How a stack adds up. */
export type Offset = {
  /** Whether each stack fills the whole axis, with shares from 0 to 1. */
  readonly isPercent?: boolean | undefined
  /** Whether values below zero grow down. */
  readonly isSigned?: boolean | undefined
  /**
   * Returns the distance that each pile moves. The piles of one stack are in
   * the order of their positions, and `tops` holds their ends.
   */
  readonly move?:
    | ((piles: readonly Pile[], tops: readonly number[]) => readonly number[])
    | undefined
}

/**
 * Lets values above zero grow up, and values below zero down. It is the usual
 * offset.
 *
 * @example
 * ```ts
 * import { Chart, Marks, Offset, Stack } from 'mazuma'
 *
 * Chart.toSvg({
 *   data: [
 *     { method: 'Card', month: 'Jan', orders: 412 },
 *     { method: 'Bank', month: 'Jan', orders: -60 },
 *     { method: 'Card', month: 'Feb', orders: 530 },
 *     { method: 'Bank', month: 'Feb', orders: 240 },
 *   ],
 *   marks: [
 *     Marks.bar({
 *       fill: 'method',
 *       stack: Stack.create({ offset: Offset.sign }),
 *       x: 'month',
 *       y: 'orders',
 *     }),
 *   ],
 * })
 * ```
 */
export const sign: Offset = { isSigned: true }

/**
 * Starts every value where the last one ended, also below zero.
 *
 * @example
 * ```ts
 * import { Chart, Marks, Offset, Stack } from 'mazuma'
 *
 * Chart.toSvg({
 *   data: [
 *     { method: 'Card', month: 'Jan', orders: 412 },
 *     { method: 'Bank', month: 'Jan', orders: -60 },
 *     { method: 'Card', month: 'Feb', orders: 530 },
 *     { method: 'Bank', month: 'Feb', orders: 240 },
 *   ],
 *   marks: [
 *     Marks.bar({
 *       fill: 'method',
 *       stack: Stack.create({ offset: Offset.zero }),
 *       x: 'month',
 *       y: 'orders',
 *     }),
 *   ],
 * })
 * ```
 */
export const zero: Offset = {}

/**
 * Lets every stack fill the whole axis. The axis then shows shares.
 *
 * @example
 * ```ts
 * import { Chart, Marks, Offset, Stack } from 'mazuma'
 *
 * Chart.toSvg({
 *   data: [
 *     { method: 'Card', month: 'Jan', orders: 412 },
 *     { method: 'Bank', month: 'Jan', orders: 180 },
 *     { method: 'Card', month: 'Feb', orders: 530 },
 *     { method: 'Bank', month: 'Feb', orders: 240 },
 *   ],
 *   marks: [
 *     Marks.bar({
 *       fill: 'method',
 *       stack: Stack.create({ offset: Offset.percent }),
 *       x: 'month',
 *       y: 'orders',
 *     }),
 *   ],
 * })
 * ```
 */
export const percent: Offset = { isPercent: true, isSigned: true }

/**
 * Puts the middle of every stack at zero, as in a stream.
 *
 * @example
 * ```ts
 * import { Chart, Marks, Offset, Stack } from 'mazuma'
 *
 * Chart.toSvg({
 *   data: [
 *     { method: 'Card', month: 'Jan', orders: 412 },
 *     { method: 'Bank', month: 'Jan', orders: 180 },
 *     { method: 'Card', month: 'Feb', orders: 530 },
 *     { method: 'Bank', month: 'Feb', orders: 240 },
 *   ],
 *   marks: [
 *     Marks.area({
 *       fill: 'method',
 *       stack: Stack.create({ offset: Offset.center }),
 *       x: 'month',
 *       y: 'orders',
 *     }),
 *   ],
 * })
 * ```
 */
export const center: Offset = { move: (_, tops) => tops.map((top) => -top / 2) }

/**
 * Moves a stack so that its layers change slope as little as possible. See
 * Byron and Wattenberg, "Stacked Graphs: Geometry and Aesthetics", 2008.
 *
 * @example
 * ```ts
 * import { Chart, Marks, Offset, Stack } from 'mazuma'
 *
 * Chart.toSvg({
 *   data: [
 *     { method: 'Card', month: 'Jan', orders: 412 },
 *     { method: 'Bank', month: 'Jan', orders: 180 },
 *     { method: 'Card', month: 'Feb', orders: 530 },
 *     { method: 'Bank', month: 'Feb', orders: 240 },
 *   ],
 *   marks: [
 *     Marks.area({
 *       fill: 'method',
 *       stack: Stack.create({ offset: Offset.wiggle }),
 *       x: 'month',
 *       y: 'orders',
 *     }),
 *   ],
 * })
 * ```
 */
export const wiggle: Offset = {
  move(piles) {
    const layers = [...new Set(piles.flat().map(({ series }) => series))].sort(
      (a, b) => a - b,
    )
    let last: readonly number[] = []
    let baseline = 0
    return piles.map((pile, i) => {
      const values = layers.map((series) =>
        pile.reduce(
          (sum, entry) => sum + (entry.series === series ? entry.value : 0),
          0,
        ),
      )
      let [total, weighted, below] = [0, 0, 0]
      for (const [layer, now] of values.entries()) {
        const change = now - (last[layer] ?? 0)
        total += now
        weighted += (below + change / 2) * now
        below += change
      }
      if (i && total) baseline -= weighted / total
      last = values
      return baseline
    })
  },
}

/** @module The order of the values in a panel. */

/** Compares two values of one position, as in `Array.sort`. */
export type Order = (a: Item, b: Item) => number

/** A value of a position with its series. */
export type Item = {
  /** The name of the series. */
  readonly name: string
  /** The number in the data. */
  readonly value: number
}

/**
 * Puts the names in the order of their letters.
 *
 * @example
 * ```ts
 * import { Chart, Line, Order, Panel } from '@wevm/sanguine'
 *
 * Chart.mount(document.body, {
 *   data: [
 *     { day: 'Mon', direct: 12, search: 30 },
 *     { day: 'Tue', direct: 48, search: 22 },
 *   ],
 *   marks: [Line.create({ x: 'day', y: ['search', 'direct'] })],
 *   parts: [Panel.create({ order: Order.byName })],
 * })
 * // The panel shows 'direct' above 'search'.
 * ```
 *
 * @param a - One value of a position.
 * @param b - The value to compare it with.
 * @returns A number below 0 when `a` comes first.
 */
export function byName(a: Item, b: Item): number {
  return a.name < b.name ? -1 : Number(a.name > b.name)
}

/**
 * Puts the largest value first.
 *
 * @example
 * ```ts
 * import { Chart, Line, Order, Panel } from '@wevm/sanguine'
 *
 * Chart.mount(document.body, {
 *   data: [
 *     { day: 'Mon', direct: 12, search: 30 },
 *     { day: 'Tue', direct: 48, search: 22 },
 *   ],
 *   marks: [Line.create({ x: 'day', y: ['direct', 'search'] })],
 *   parts: [Panel.create({ order: Order.byValue })],
 * })
 * // The panel shows 'search 30' first on 'Mon', and 'direct 48' on 'Tue'.
 * ```
 *
 * @param a - One value of a position.
 * @param b - The value to compare it with.
 * @returns A number below 0 when `a` comes first.
 */
export function byValue(a: Item, b: Item): number {
  return b.value - a.value
}

/** @module The order of the values in a panel. */
import type { Named, Order } from './internal/stops.js'

export type { Order }

/** Puts the names in the order of their letters. */
export function byName(a: Named, b: Named): number {
  return a.name < b.name ? -1 : Number(a.name > b.name)
}

/** Puts the largest value first. */
export function byValue(a: Named, b: Named): number {
  return b.value - a.value
}

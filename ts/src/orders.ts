/** @module The order of the values in a panel. */
import type { Order } from './internal/stops.js'

export type { Order }

/** Puts the names in the order of their letters. */
export const byName: Order = (a, b) => (a.name < b.name ? -1 : Number(a.name > b.name))

/** Puts the largest value first. */
export const byValue: Order = (a, b) => b.value - a.value

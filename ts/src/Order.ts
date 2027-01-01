/** @module The order of the values in a panel. */

/** Compares two values of one position, as in `Array.sort`. */
export type Order = (a: Item, b: Item) => number

export type Item = { readonly name: string; readonly value: number }

/** Puts the names in the order of their letters. */
export function byName(a: Item, b: Item): number {
  return a.name < b.name ? -1 : Number(a.name > b.name)
}

/** Puts the largest value first. */
export function byValue(a: Item, b: Item): number {
  return b.value - a.value
}

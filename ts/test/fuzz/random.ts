// A small generator with a seed. The same seed gives the same numbers on every
// machine.

export type Random = {
  /** Returns a whole number from 0 up to `count`. */
  readonly below: (count: number) => number
  readonly pick: <T>(items: readonly T[]) => T
}

/** Starts the generator mulberry32. */
export function create(seed: number): Random {
  let state = seed >>> 0
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0
    let value = state
    value = Math.imul(value ^ (value >>> 15), value | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
  const below = (count: number) => Math.floor(next() * count)
  const pick = <T>(items: readonly T[]) => {
    const item = items[below(items.length)]
    if (item === undefined) throw new Error('The list is empty.')
    return item
  }
  return { below, pick }
}

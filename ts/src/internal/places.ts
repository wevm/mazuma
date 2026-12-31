/** @module The count of decimals that numbers share. */
import { power } from './numbers.js'

/** Returns the count of decimals that a value needs in a text. */
export function placesOf(value: number): number {
  const most = Math.abs(value) < 1 ? 6 : 2
  let count = 0
  for (; count < most; count++) {
    const scaled = Math.abs(value) * power(count)
    if (Math.abs(scaled - Math.round(scaled)) < 1e-6) break
  }
  return count
}

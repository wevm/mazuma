/** @module One axis in use, with the range of its data. */
import type { Track } from './scene.js'

export type { Track }

/** Returns the place of a name, and adds it when it is new. */
export function place(names: Map<string, number>, name: string): number {
  if (!names.has(name)) names.set(name, names.size)
  return names.get(name)!
}

/** Returns the smallest and the largest number. A list can be too long for `Math.min`. */
export function rangeOf(numbers: Iterable<number>): readonly [least: number, most: number] {
  let [least, most] = [Infinity, -Infinity]
  for (const value of numbers) [least, most] = [Math.min(least, value), Math.max(most, value)]
  return [least, most]
}

/** Returns the pixel of a value. A value outside the domain has a pixel outside the plot. */
export const px = ({ hi, lo, range: [from, to] }: Track, value: number): number =>
  from + (to - from) * ((value - lo) / (hi - lo))

/** Returns the space of one position in pixels. */
export const bandOf = ({ band = 1, hi, lo, range: [from, to] }: Track): number =>
  (Math.abs(to - from) / (hi - lo)) * band

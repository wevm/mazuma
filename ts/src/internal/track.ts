/** @module One axis in use, with the range of its data. */
import type * as Axis from '../Axis.js'

/** Returns the place of a name, and adds it when it is new. */
export function place(names: Map<string, number>, name: string): number {
  if (!names.has(name)) names.set(name, names.size)
  return names.get(name)!
}

/** Returns every label that needs space, with the ones from before a range. */
export function keptOf(track: Axis.Track): Axis.Track['labels'] {
  const { labels, whole } = track
  return whole ? [...labels, ...whole.labels] : labels
}

/**
 * Returns the next power of two. Each step of labels then keeps the ones of the
 * next step.
 */
export function doubled(step: number): number {
  let power = 1
  while (power < step) power *= 2
  return power
}

/**
 * Returns the pixel of a value. A value outside the domain has a pixel outside
 * the plot.
 */
export function px(track: Axis.Track, value: number): number {
  const {
    bend,
    hi,
    lo,
    range: [from, to],
  } = track
  return from + (to - from) * ((bend(value) - bend(lo)) / (bend(hi) - bend(lo)))
}

/** Returns the space of one position in pixels. */
export function bandOf(track: Axis.Track): number {
  const {
    band = 1,
    hi,
    lo,
    range: [from, to],
  } = track
  return (Math.abs(to - from) / (hi - lo)) * band
}

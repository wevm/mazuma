/** @module An axis that measures values, with round numbers at its ends. */
import * as Numbers from './numbers.js'
import type { Track } from './scene.js'

/** Steps that a reader can add without effort, with the cost of each one. */
const choices = [[1, 0], [2, 0.02], [2.5, 0.04], [5, 0.02]] as const

/** Round values at equal distance. */
type Grid = {
  /** Returns a multiple of the step. It is the double nearest to the decimal number. */
  readonly at: (index: number) => number
  /** The multiples that lie just outside the range, or at its ends. */
  readonly first: number
  readonly last: number
  /** The count of decimals that tells two values apart. */
  readonly places: number
}

/**
 * Returns the best grid for a range for an axis. The search scores the coverage, the
 * density, and the simplicity of each one, as in Talbot, Lin, and Hanrahan, "An Extension of
 * Wilkinson's Algorithm", 2010.
 */
function choose({ ticks = 3 }: Track, lo: number, hi: number): Grid {
  let best!: Grid
  let most = -Infinity
  const base = Numbers.decade((hi - lo) / ticks) - 1
  for (let exponent = base; exponent < base + 3; exponent++)
    for (const [step, cost] of choices) {
      const scale = Numbers.power(Math.abs(exponent))
      const at = (index: number) => (exponent < 0 ? (index * step) / scale : index * step * scale)
      const first = Math.floor(lo / at(1) + 1e-9)
      const last = Math.ceil(hi / at(1) - 1e-9)
      const steps = last - first
      // A reader misses an absent line more than an extra one.
      const density = (steps - ticks) * (steps > ticks ? 0.09 : -0.13)
      const score = (hi - lo) / (at(1) * steps) - density - cost
      if (!steps || steps > 12 || score <= most) continue
      most = score
      best = { at, first, last, places: Math.max(Number(step === 2.5) - exponent, 0) }
    }
  return best
}

/** Returns a range that has a length. Doubles cannot tell the ticks of a tiny one apart. */
export function widen([lo, hi]: readonly [number, number]): readonly [lo: number, hi: number] {
  if (lo > hi) return [0, 1]
  const size = Math.max(-lo, hi)
  return hi - lo > size * 1e-9 ? [lo, hi] : [lo - size * 0.1, hi + (size * 0.1 || 1)]
}

/** Returns the number of steps for a level axis. A wide chart has more. */
export const stepsOf = (width: number): number => Numbers.clamp(Math.floor(width / 110), 2, 8)

/** Labels the round values between the two ends of an axis. */
export function label(track: Track, format = track.format ?? Numbers.plain): void {
  const { hi, lo } = track
  const { at, places } = choose(track, lo, hi)
  for (let i = Math.ceil(lo / at(1) - 1e-9); i <= hi / at(1) + 1e-9; i++)
    track.labels.push([format(at(i), places, true), at(i)])
}

/** Decides the ends of an axis that measures. Bars start at zero, so their range holds it. */
export function fit(track: Track): void {
  const { domain } = track
  const [lo, hi] = track.extend?.() ?? [track.lo, track.hi || Number(!track.lo)]
  const { at, first, last } = choose(track, lo, hi)
  track.lo = domain?.[0] ?? at(first)
  track.hi = domain?.[1] ?? at(last)
  label(track)
}

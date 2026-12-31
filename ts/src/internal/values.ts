/** @module An axis that measures values, with round numbers at its ends. */
import * as Numbers from './numbers.js'
import type { Scale, Scene, Track } from './types.js'

/** Steps that a reader can add without effort, with the cost of each one. */
const choices = [[1, 0], [2, 0.02], [2.5, 0.04], [5, 0.02]] as const

/**
 * Round values at equal distance. `at` returns a multiple of the step, as the double nearest to the
 * decimal number. The first and the last multiple lie just outside the range, or at its ends.
 * `places` is the count of decimals that tells two values apart.
 */
type Grid = readonly [
  at: (index: number) => number,
  first: number,
  last: number,
  places: number,
]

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
      best = [at, first, last, Math.max(Number(step === 2.5) - exponent, 0)]
    }
  return best
}

/** Labels the round values between the two ends of an axis. */
export function label(track: Track, format = track.format ?? Numbers.plain): void {
  const { hi, lo } = track
  const [at, , , places] = choose(track, lo, hi)
  for (let i = Math.ceil(lo / at(1) - 1e-9); i <= hi / at(1) + 1e-9; i++)
    track.labels.push([format(at(i), places, true), at(i)])
}

/** Decides the ends of an axis that measures. Bars start at zero, so their range holds it. */
function fit(track: Track, scene: Scene): void {
  const [lo, hi] = track.ends?.(scene, track) ?? [track.lo, track.hi || Number(!track.lo)]
  const [at, first, last] = choose(track, lo, hi)
  // An own range can set the domain, so it comes first.
  const { domain } = track
  track.lo = domain?.[0] ?? at(first)
  track.hi = domain?.[1] ?? at(last)
  label(track)
}

/** The scale of an axis that measures, when the chart has no other. */
export const measure = { fit } as Scale

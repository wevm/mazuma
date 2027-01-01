/** @module An axis that measures values, with round numbers at its ends. */
import type * as Axis from '../Axis.js'
import type * as Scale from '../Scale.js'
import type * as Scene from '../Scene.js'
import * as Numbers from './numbers.js'

/**
 * Round values at equal distance. `at` returns a multiple of the step, as the
 * double nearest to the decimal number. The first and the last multiple lie
 * just outside the range, or at its ends. `places` is the count of decimals
 * that tells two values apart.
 */
type Grid = readonly [
  at: (index: number) => number,
  first: number,
  last: number,
  places: number,
]

/** Labels the round values between the two ends of an axis. */
export function label(
  track: Axis.Track,
  format = track.format ?? Numbers.plain,
): void {
  const { hi, lo } = track
  if (lo >= hi) {
    // No value lies in the domain. An axis far from all of them leaves the plot
    // empty.
    track.lo = 1e30
    track.hi = 2e30
    return
  }
  const [at, , , places] = choose(track, lo, hi)
  for (let i = Math.ceil(lo / at(1) - 1e-9); i <= hi / at(1) + 1e-9; i++)
    track.labels.push([format(at(i), places, true), at(i)])
}

/** The scale of an axis that measures, when the chart has no other. */
export const measure = { fit } as Scale.Scale

/**
 * Returns the best grid for a range for an axis. The search scores the
 * coverage, the density, and the simplicity of each one, as in Talbot, Lin, and
 * Hanrahan, "An Extension of Wilkinson's Algorithm", 2010.
 */
function choose(track: Axis.Track, lo: number, hi: number): Grid {
  const { ticks = 3 } = track
  // One of the longest steps always fits, and no score is below the first one.
  let best!: Grid
  let most!: number
  const base = Numbers.decade((hi - lo) / ticks) - 1
  // Many ticks need the longest steps, because no axis shows more than 12.
  for (let exponent = base; exponent < base + 5; exponent++)
    // Steps that a reader can add without effort, with the cost of each one.
    for (const [step, cost] of [
      [1, 0],
      [2, 0.02],
      [2.5, 0.04],
      [5, 0.02],
    ] as const) {
      const scale = Numbers.power(Math.abs(exponent))
      const at = (index: number) =>
        exponent < 0 ? (index * step) / scale : index * step * scale
      const first = Math.floor(lo / at(1) + 1e-9)
      const last = Math.ceil(hi / at(1) - 1e-9)
      const steps = last - first
      const score =
        (hi - lo) / (at(1) * steps) -
        // A reader misses an absent line more than an extra one.
        (steps - ticks) * (steps > ticks ? 0.09 : -0.13) -
        cost
      if (!steps || steps > 12 || score <= most) continue
      most = score
      best = [at, first, last, Math.max(Number(step === 2.5) - exponent, 0)]
    }
  return best
}

/**
 * Decides the ends of an axis that measures. Bars start at zero, so their range
 * holds it.
 */
function fit(track: Axis.Track, scene: Scene.Scene): void {
  const [lo, hi] = track.ends?.(scene, track) ?? [
    track.lo,
    track.hi || Number(!track.lo),
  ]
  const [at, first, last] = choose(track, lo, hi)
  // An own range can set the domain, so it comes first.
  const { domain } = track
  track.lo = domain?.[0] ?? at(first)
  track.hi = domain?.[1] ?? at(last)
  label(track)
}

/** @module An axis with a power of its numbers. */
import { type Bend, raise, setEnds } from '../internal/bent.js'
import { dataOf, widen } from '../internal/ends.js'
import { isMeasure } from '../internal/scene.js'
import type { Scale } from '../internal/types.js'
import { linear } from './linear.js'

/**
 * Places numbers by the distance of their powers. An exponent below 1 gives small values more
 * space. `exponent` goes from 0.01 to 10.
 */
export function power(exponent = 0.5): Scale {
  const to =
    (exponent: number): Bend =>
    (value) =>
      Math.sign(value) * raise(Math.abs(value), exponent)
  return {
    ...linear,
    fit(track, scene) {
      Object.assign(track, { bend: to(exponent), straighten: to(1 / exponent) })
      if (isMeasure(scene, track)) return linear.fit(track, scene)
      const range = widen((track.ends ?? dataOf)(scene, track))
      setEnds(track, scene, range)
      const { band = 1, hi, lo } = track
      // The labels are the ones of an axis with these two ends.
      linear.fit(Object.assign(track, { domain: [lo, hi] }), scene)
      track.band = band
    },
  }
}

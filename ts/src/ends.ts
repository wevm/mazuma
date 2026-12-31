/** @module Ranges of an axis that the author decides. */
import { dataOf, ends } from './internal/ends.js'
import type { Ends } from './internal/types.js'

/** Lets the axis follow the data, also below bars. */
export const free: Ends = (scene, track) => ends(scene, track, false)

/** Lets the axis start at zero, also below a line. */
export const fromZero: Ends = (scene, track) => ends(scene, track, true)

/**
 * Changes one end or both ends of the data, and keeps them without rounding. `null` leaves an end
 * to the axis. `stretch(null, (most) => most * 1.1)` adds a tenth to the largest value.
 */
export const stretch =
  (
    low: ((least: number) => number) | null, high: ((most: number) => number) | null,
    next: Ends = ends,
  ): Ends =>
  (scene, track) => {
    let [least, most] = dataOf(scene, track)
    if (least > most) [least, most] = [0, track.scale.unit ?? 1]
    const own = [low?.(least), high?.(most)]
    const [lo = own[0], hi = own[1]] = track.domain ?? []
    track.domain = [lo ?? own[0] ?? null, hi ?? own[1] ?? null]
    return next(scene, track)
  }

/** @module Ranges of an axis that the author decides. */
import { dataOf, ends } from './internal/ends.js'
import { isMeasure } from './internal/scene.js'
import type { Ends, Scene, Track } from './internal/types.js'

/** Lets the axis follow the data, also below bars. */
export function free(
  scene: Scene,
  track: Track,
): readonly [least: number, most: number] {
  return ends(scene, track, false)
}

/** Lets the axis start at zero, also below a line. */
export function fromZero(
  scene: Scene,
  track: Track,
): readonly [least: number, most: number] {
  return ends(scene, track, true)
}

/**
 * Changes one end or both ends of the data, and keeps them without rounding. `null` leaves an end
 * to the axis. `stretch(null, (most) => most * 1.1)` adds a tenth to the largest value.
 */
export function stretch(
  low: ((least: number) => number) | null,
  high: ((most: number) => number) | null,
  next?: Ends,
): Ends {
  return (scene, track) => {
    let [least, most] = dataOf(scene, track)
    if (least > most) [least, most] = [0, track.scale.unit ?? 1]
    const own = [low?.(least), high?.(most)]
    const [lo = own[0], hi = own[1]] = track.domain ?? []
    track.domain = [lo ?? own[0] ?? null, hi ?? own[1] ?? null]
    // An axis with positions alone follows them, and it needs no zero.
    return (next ?? (isMeasure(scene, track) ? ends : dataOf))(scene, track)
  }
}

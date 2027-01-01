/** @module An angle and a radius in place of two straight axes. */
import type * as Axis from '../Axis.js'
import * as Circle from './circle.js'
import * as Numbers from './numbers.js'
import * as Track from './track.js'

/** How values become places on a circle. */
export type Wheel = Circle.Slice & {
  readonly angle: Axis.Track
  /**
   * The axes that name bars. A line alone starts at the first end of an open
   * circle.
   */
  readonly bars: ReadonlySet<Axis.Track>
  readonly radius: Axis.Track
}

/**
 * Returns whether the circle closes, so that the first name follows the last
 * one.
 */
export function isWhole(wheel: Wheel): boolean {
  const { end, start } = wheel
  return Math.abs(end - start) >= Circle.full
}

/** Returns 1 for a circle against the clock, and -1 for one with the clock. */
export function wayOf(wheel: Wheel): number {
  const { end, start } = wheel
  return end > start ? 1 : -1
}

/**
 * Returns the space of one position: degrees around the circle, or pixels along
 * the radius.
 */
export function bandOf(wheel: Wheel, track: Axis.Track): number {
  const { angle, bars, end, inner, outer, start } = wheel
  const isAngle = track === angle
  const length = isAngle ? Math.abs(end - start) : outer - inner
  if (!track.scale.isBand)
    return (length * (track.band ?? 1)) / (track.hi - track.lo)
  const count = Math.max(track.names.size, 1)
  // The last name of a line lies at the end of an open circle.
  const isTight = isAngle && !bars.has(track) && !isWhole(wheel)
  return length / (isTight ? Math.max(count - 1, 1) : count)
}

/** Returns the angle of a value, or its distance from the center. */
export function placeOf(
  wheel: Wheel,
  track: Axis.Track,
  value: number,
): number {
  const { angle, end, inner, outer, start } = wheel
  const isAngle = track === angle
  const isBack = !!track.extra?.reverse
  const [from, to] = isAngle ? [start, end] : [inner, outer]
  if (!track.scale.isBand) {
    const range = isBack ? ([to, from] as const) : ([from, to] as const)
    return Track.px(
      { ...track, range },
      Numbers.clamp(value, track.lo, track.hi),
    )
  }
  const band = bandOf(wheel, track)
  const way = wayOf(wheel)
  // The first name is the outermost ring. The names then read down beside their
  // rings.
  if (!isAngle)
    return isBack ? inner + (value + 0.5) * band : outer - (value + 0.5) * band
  if (isWhole(wheel)) return start + (isBack ? -way : way) * value * band
  const at = (value + (wheel.bars.has(track) ? 0.5 : 0)) * band
  return isBack ? end - way * at : start + way * at
}

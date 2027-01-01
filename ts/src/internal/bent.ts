/** @module Axes where equal distances are not equal numbers. */
import type * as Axis from '../Axis.js'
import type * as Scene from '../Scene.js'
import { gapOf, isMeasure, positionsOf } from './scene.js'

/** Moves a value to a space where the axis is straight, or back. */
export type Bend = (value: number) => number

/**
 * Raises a number to a power. Products and square roots have one result in
 * every engine, and `Math.pow` does not. The digits of the exponent below the
 * point choose the roots.
 */
export function raise(value: number, exponent: number): number {
  let result = 1
  for (let whole = Math.floor(exponent); whole; whole--) result *= value
  for (let rest = exponent % 1; rest; rest = (rest * 2) % 1) {
    value = Math.sqrt(value)
    if (rest >= 0.5) result *= value
  }
  return result
}

/**
 * Decides the ends of an axis from the range of its data. Bars at the ends of a
 * base axis take half of their space from the outside, and the space of one
 * position follows the straight axis.
 */
export function setEnds(
  track: Axis.Track,
  scene: Scene.Scene,
  range: readonly [least: number, most: number],
): void {
  const [lo, hi] = range
  const { bend, domain, pad, straighten = (value: number) => value } = track
  const positions = positionsOf(scene, track)
  track.gap = gapOf(positions) ?? 1
  const gap = gapOf([...new Set(positions.map(bend))]) ?? 1
  const hasBars = pad === 0 && !isMeasure(scene, track)
  const move = (end: number, distance: number) =>
    hasBars ? straighten(bend(end) + distance) : end
  track.lo = domain?.[0] ?? move(lo, -gap / 2)
  track.hi = domain?.[1] ?? move(hi, gap / 2)
  track.band = gap * ((track.hi - track.lo) / (bend(track.hi) - bend(track.lo)))
}

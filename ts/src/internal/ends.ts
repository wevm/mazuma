/** @module The range of an axis that holds more than bars. */
import type * as Axis from '../Axis.js'
import type * as Scene from '../Scene.js'
import * as Numbers from './numbers.js'
import { positionsOf } from './scene.js'

/**
 * Returns the smallest and the largest number. A list can be too long for
 * `Math.min`.
 */
export function rangeOf(
  numbers: Iterable<number>,
): readonly [least: number, most: number] {
  let [least, most] = [Infinity, -Infinity]
  for (const value of numbers)
    [least, most] = [Math.min(least, value), Math.max(most, value)]
  return [least, most]
}

/**
 * Returns a range that has a length. Doubles cannot tell the ticks of a tiny
 * one apart.
 */
export function widen(
  range: readonly [number, number],
): readonly [lo: number, hi: number] {
  const [lo, hi] = range
  if (lo > hi) return [0, 1]
  const size = Math.max(-lo, hi)
  return hi - lo > size * 1e-9
    ? [lo, hi]
    : [lo - size * 0.1, hi + (size * 0.1 || 1)]
}

/** Returns the number of steps for a level axis. A wide chart has more. */
export function stepsOf(width: number): number {
  return Numbers.clamp(Math.floor(width / 110), 2, 8)
}

/** Returns whether an axis runs from left to right. */
export function isLevel(scene: Scene.Scene, track: Axis.Track): boolean {
  const { tracks } = scene
  return Object.entries(tracks).some(
    ([name, own]) => own === track && name < 'y',
  )
}

/** Returns the range of the data on an axis. */
export function dataOf(
  scene: Scene.Scene,
  track: Axis.Track,
): readonly [least: number, most: number] {
  const ends = scene.sources.flatMap(([, values, entries]) =>
    values === track ? entries.flatMap(({ from, to }) => [from, to]) : [],
  )
  return rangeOf([
    ...ends,
    ...positionsOf(scene, track),
    ...(track.points ?? []),
  ])
}

/** Lets a mark leave zero out of its axis. */
export function free(track: Axis.Track, mark: number): unknown {
  return (track.free ??= new Set()).add(mark)
}

/**
 * Returns the range of an axis that measures, with zero when the marks need it.
 * `hasZero` decides in their place.
 */
export function ends(
  scene: Scene.Scene,
  track: Axis.Track,
  hasZero?: boolean,
): readonly [least: number, most: number] {
  const isMeasured = scene.sources.some(
    ([, own], i) => own === track && !track.free?.has(i),
  )
  // A wide axis has more steps, except below bars.
  if (isLevel(scene, track) && !isMeasured) track.ticks ??= stepsOf(scene.width)
  let [lo, hi] = dataOf(scene, track)
  if (track.share) return track.share(lo, hi)
  // Zero costs little space when the values reach far past it, and it makes
  // sizes comparable.
  const isNear = (lo > 0 && lo <= hi * 0.4) || (hi < 0 && hi >= lo * 0.4)
  if (hasZero ?? (isMeasured || isNear))
    [lo, hi] = [Math.min(lo, 0), Math.max(hi, 0)]
  return widen([lo, hi])
}

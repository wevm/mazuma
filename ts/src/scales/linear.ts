/** @module An axis with numbers. */
import { ends, isLevel, rangeOf, stepsOf, widen } from '../internal/ends.js'
import * as Numbers from '../internal/numbers.js'
import { placesOf } from '../internal/places.js'
import { gapOf, isMeasure, positionsOf } from '../internal/scene.js'
import type { Scale, Track } from '../internal/types.js'
import * as Values from '../internal/values.js'

// Every scale for numbers reads its values and writes them in the same way.
export function label(
  track: Track,
  values: readonly number[],
): Track['labels'] {
  const isYears = track.isYears && !track.format
  const write = (value: number) =>
    isYears
      ? Numbers.text(value)
      : (track.format ?? Numbers.plain)(value, placesOf(value), true)
  return values.map((value) => [write(value), value])
}
export function name(_: Track, at: number): string {
  return Numbers.text(at)
}
export function read(_: Track, cell: unknown): number | undefined {
  return Number.isFinite(cell) ? (cell as number) : undefined
}

/** Places numbers by their distance. The ends take round values only on an axis that measures. */
export const linear: Scale = {
  fit(track, scene) {
    if (isMeasure(scene, track)) {
      track.ends ??= ends
      return Values.measure.fit(track, scene)
    }
    const positions = positionsOf(scene, track)
    // An own range can set the domain, so it comes first.
    const range =
      track.ends?.(scene, track) ??
      rangeOf([...positions, ...(track.points ?? [])])
    const { domain } = track
    const [lo, hi] = widen(range)
    track.band = gapOf(positions) ?? 1
    const half = track.pad === 0 ? track.band / 2 : 0
    track.lo = domain?.[0] ?? lo - half
    track.hi = domain?.[1] ?? hi + half
    // Whole numbers that look like years have no comma.
    const isYears =
      track.lo >= 1500 &&
      track.hi <= 2200 &&
      positions.every((at) => at % 1 === 0)
    track.isYears = isYears && positions.length > 0
    const ticks =
      track.ticks ?? (isLevel(scene, track) ? stepsOf(scene.width) : 3)
    const format = track.format ?? (track.isYears ? Numbers.text : undefined)
    Values.label(Object.assign(track, { ticks }), format)
  },
  label,
  name,
  read,
}

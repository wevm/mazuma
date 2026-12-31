/** @module An axis with dates. */
import * as Dates from '../internal/dates.js'
import { dataOf, ends } from '../internal/ends.js'
import * as Numbers from '../internal/numbers.js'
import { gapOf, isMeasure, positionsOf } from '../internal/scene.js'
import type { Scale, Track } from '../internal/types.js'

/** Names dates. A name leaves out what the one before it already states. */
function label(track: Track, times: readonly number[]): Track['labels'] {
  return Dates.labels(times).map((name, i) => [
    track.format?.(times[i]!) ?? name,
    times[i]!,
  ])
}

/**
 * Places dates such as `2026-12-30` by their distance, and also a `Date`. A number counts
 * milliseconds since 1970.
 */
export const time: Scale = {
  fit(track, scene) {
    // Lines ask for the zero of numbers, and the zero of a time is a day in 1970.
    const read = track.ends === ends ? dataOf : (track.ends ?? dataOf)
    let [lo, hi] = read(scene, track)
    // An own range can set the domain, so it comes first.
    const {
      domain,
      ticks = Numbers.clamp(Math.floor(scene.width / 100), 2, 8),
    } = track
    if (lo > hi) [lo, hi] = [0, Dates.day]
    const band = (track.band = gapOf(positionsOf(scene, track)) ?? Dates.day)
    const hasBars = track.pad === 0 && !isMeasure(scene, track)
    const half = hasBars ? band / 2 : lo === hi ? Dates.day / 2 : 0
    lo = track.lo = domain?.[0] ?? lo - half
    hi = track.hi = domain?.[1] ?? hi + half
    // Labels between two values of the data would name times that the chart does not show.
    let times = Dates.ticks(lo, hi, ticks, band)
    if (!times.length) times = Dates.ticks(lo, hi, ticks, 0)
    track.labels = label(track, times)
  },
  label,
  name: (_, at) => Dates.nameOf(at),
  read(_, cell) {
    if (typeof cell === 'string') return Dates.parse(cell)
    if (cell instanceof Date) cell = Number(cell)
    return Number.isFinite(cell) ? (cell as number) : undefined
  },
  unit: Dates.day,
}

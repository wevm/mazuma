/** @module An axis with dates. */
import * as Dates from '../internal/dates.js'
import * as Numbers from '../internal/numbers.js'
import { gapOf, positionsOf, type Scale } from '../internal/scene.js'

/** Places dates such as `2026-12-30` by their distance. A number counts milliseconds since 1970. */
export const time: Scale = {
  fit(track, scene) {
    const { domain, ticks = Numbers.clamp(Math.floor(scene.width / 100), 2, 8) } = track
    const positions = positionsOf(scene, track)
    let [lo = 0, hi = Dates.day] = [positions[0], positions.at(-1)]
    const band = (track.band = gapOf(positions) ?? Dates.day)
    const half = track.pad === 0 ? band / 2 : lo === hi ? Dates.day / 2 : 0
    lo = track.lo = domain?.[0] ?? lo - half
    hi = track.hi = domain?.[1] ?? hi + half
    // Labels between two values of the data would name times that the chart does not show.
    let times = Dates.ticks(lo, hi, ticks, band)
    if (!times.length) times = Dates.ticks(lo, hi, ticks, 0)
    const names = Dates.labels(times)
    track.labels = times.map((at, i) => [track.format?.(at) ?? names[i]!, at])
  },
  name: (_, at) => Dates.nameOf(at),
  read(_, cell) {
    if (typeof cell === 'string') return Dates.parse(cell)
    return Number.isFinite(cell) ? (cell as number) : undefined
  },
}

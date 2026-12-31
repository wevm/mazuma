/** @module An axis with numbers. */
import * as Numbers from '../internal/numbers.js'
import { gapOf, positionsOf, type Scale } from '../internal/scene.js'
import * as Track from '../internal/track.js'
import * as Values from '../internal/values.js'

/** Places numbers by their distance. The ends take round values only on an axis that measures. */
export const linear: Scale = {
  fit(track, scene) {
    if (scene.sources.some(({ values }) => values === track)) return Values.fit(track)
    const { domain } = track
    const positions = positionsOf(scene, track)
    const [lo, hi] = Values.widen(Track.rangeOf(positions))
    track.band = gapOf(positions) ?? 1
    const half = track.pad === 0 ? track.band / 2 : 0
    track.lo = domain?.[0] ?? lo - half
    track.hi = domain?.[1] ?? hi + half
    // Whole numbers that look like years have no comma.
    const isYears = track.lo >= 1500 && track.hi <= 2200 && positions.every((at) => at % 1 === 0)
    const ticks = track.ticks ?? (scene.direction ? 3 : Values.stepsOf(scene.width))
    const format = track.format ?? (isYears && positions.length ? Numbers.text : undefined)
    Values.label(Object.assign(track, { ticks }), format)
  },
  name: (_, at) => Numbers.text(at),
  read: (_, cell) => (Number.isFinite(cell) ? (cell as number) : undefined),
}

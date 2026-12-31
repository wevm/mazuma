/** @module An axis with names, in the order of the data. */
import * as Numbers from '../internal/numbers.js'
import * as Track from '../internal/track.js'
import type { Scale } from '../internal/types.js'

/** Gives each name the same space. Dates and numbers are names here too. */
export const band: Scale = {
  fit(track) {
    track.labels = [...track.names]
    // Lines start at the edge of the plot. Every other mark needs space around its name.
    const half = track.pad && track.labels[1] ? 0 : 0.5
    track.lo = -half
    track.hi = Math.max(track.labels.length - 1, 0) + half
  },
  isBand: true,
  // A mark on another axis can have a position without a name here.
  name: (track, at) => track.labels[at | 0]?.[0] ?? '',
  read: (track, cell) => Track.place(track.names, Numbers.text(cell)),
}

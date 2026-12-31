/** @module Values that grow to the right, beside an upright base axis. */
import { axes } from './axes.js'
import type { Axes } from './chart.js'
import type { Scene, Track } from './internal/types.js'

/**
 * Lets the values grow to the right, and puts the names on the left. It takes the place of `axes`,
 * as in `axes: level()`, and it takes the same options. `x` of each mark then holds the numbers.
 */
export function level(options: axes.Options = {}, space?: axes.Space): Axes {
  return { ...axes(options, space), isLevel: true, order } as Axes
}

/** Returns the axes in the order of their first use. The level axis of a mark is the first one. */
function order(scene: Scene): readonly (readonly [string, Track])[] {
  const { sources, tracks } = scene
  const all = Object.entries(tracks)
  const known = new Set<Track>()
  // A mark of a level chart makes its upright axis first.
  for (const [base, values] of sources) {
    const at = all.findIndex(([, track]) => track === base)
    const isPair = !known.has(base) && all[at + 1]?.[1] === values
    if (isPair) all.splice(at, 2, all[at + 1]!, all[at]!)
    known.add(base)
  }
  return all
}

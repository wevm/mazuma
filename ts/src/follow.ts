/** @module Values on several base axes at one position. */
import type { Join } from './internal/stops.js'
import * as Track from './internal/track.js'

/**
 * Moves every value to the position of its row on one base axis, such as `follow('x')`. Without it,
 * marks on two axes meet when they share a pixel.
 */
export function follow(axis: string): Join {
  return {
    axis,
    move(base, sources) {
      /** The places of the rows. Two marks can have rows of their own. */
      const rows = new Map(
        sources.flatMap(([, , , , , data = []]) =>
          data.map((row, i) => [row, i]),
        ),
      )
      /** The position of each row. A row without a value has one as well. */
      const steps = new Map(
        sources.flatMap(([own, , entries, , , , all = entries]) =>
          own === base ? all.map(({ at, row }) => [rows.get(row), at]) : [],
        ),
      )
      return (found) => {
        if (found.source[0] === base) return found
        const at = steps.get(rows.get(found.entry.row))
        if (at === undefined) return undefined
        const along = Track.px(base, at)
        // Such a value has no shape at the position, so a point marks its own place.
        const line = Math.abs(along - found.along) < 0.05 ? undefined : 0
        const read = () => ({
          ...found.read(),
          box: undefined,
          line,
          shape: undefined,
        })
        return {
          ...found,
          along,
          at,
          read,
          title: () => base.scale.name(base, at),
        }
      }
    },
  }
}

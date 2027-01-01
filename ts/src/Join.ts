/** @module How the values of two axes meet in a panel. */
import type * as Axis from './Axis.js'
import type * as Scene from './Scene.js'
import type { Found } from './internal/stops.js'
import * as Track from './internal/track.js'

/** Moves the values of the other axes to the axis of one mark. */
export type Join = {
  /** The name of the axis. */
  readonly axis: string
  /**
   * Returns a function that moves one value. A row without a position leaves.
   */
  readonly move: (
    base: Axis.Track,
    sources: readonly Scene.Source[],
  ) => (found: Found) => Found | undefined
}

/**
 * Moves every value to the position of its row on one base axis. Without it,
 * marks on two axes meet when they share a pixel.
 *
 * @example
 * ```ts
 * import { Axes, Chart, Join, Marks, Parts, Scale } from 'mazuma'
 *
 * Chart.mount(document.body, {
 *   axes: Axes.create({ x2: { scale: Scale.linear } }),
 *   data: [
 *     { day: 'Mon', price: 4, share: 0, sold: 30 },
 *     { day: 'Tue', price: 6, share: 20, sold: 25 },
 *     { day: 'Wed', price: 5, share: 100, sold: 28 },
 *   ],
 *   marks: [
 *     Marks.line({ x: 'day', y: 'sold' }),
 *     Marks.line({ axis: { x: 'x2' }, x: 'share', y: 'price' }),
 *   ],
 *   parts: [Parts.panel({ join: Join.follow('x') })],
 * })
 * // A pointer on 'Tue' shows 'sold 25' and 'price 6'.
 * ```
 *
 * @param axis - The name of the axis with the positions.
 * @returns A join for `Parts.panel`.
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
        // Such a value has no shape at the position, so a point marks its own
        // place.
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

/**
 * @module What answers a pointer in a panel, what opens it, and which axis it
 * follows.
 */
import type * as Axis from './Axis.js'
import type * as Chart from './Chart.js'
import type * as Mode from './Mode.js'
import type * as Scene from './Scene.js'
import { ownersOf } from './internal/owner.js'
import { placeOf, shapesAt } from './internal/pointer.js'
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

/** Decides whether an event moves the panel, such as `Target.click`. */
export type Trigger = (
  event: PointerEvent,
  now: Mode.Target,
  next: Mode.Target,
) => Mode.Target

/** Returns whether a place answers a pointer, such as `Target.onMark`. */
export type Reach = (stage: Chart.Stage, event: PointerEvent) => boolean

/**
 * Moves every value to the position of its row on one base axis, such as
 * `Target.follow('x')`. Without it, marks on two axes meet when they share a
 * pixel.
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

/**
 * Opens the panel with a click. A second click at the same place, a click
 * beside the chart, or the key Escape closes it.
 */
export function click(
  event: PointerEvent,
  now: Mode.Target,
  next: Mode.Target,
): Mode.Target {
  const { type } = event
  if (type !== 'pointerdown') return now
  return next[0] === now[0] && next[1] === now[1] ? [-1] : next
}

/**
 * Lets a dot, a slice, or another shape answer alone, and not the space beside
 * it.
 */
export function onMark(stage: Chart.Stage, event: PointerEvent): boolean {
  return shapesAt(stage, event).some((at) => ownersOf(stage.scene, at)[0])
}

/** Lets the plot answer, and not the whole card. */
export function inPlot(stage: Chart.Stage, event: PointerEvent): boolean {
  const {
    plot: [left, top, across, down],
  } = stage.scene
  const [x, y] = placeOf(stage, event)
  return x >= left && x <= left + across && y >= top && y <= top + down
}

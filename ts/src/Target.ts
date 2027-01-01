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
 * Moves every value to the position of its row on one base axis. Without it,
 * marks on two axes meet when they share a pixel.
 *
 * @example
 * ```ts
 * import { Axes, Chart, Line, Panel, Scale, Target } from '@wevm/sanguine'
 *
 * Chart.mount(document.body, {
 *   axes: Axes.create({ x2: { scale: Scale.linear } }),
 *   data: [
 *     { day: 'Mon', price: 4, share: 0, sold: 30 },
 *     { day: 'Tue', price: 6, share: 20, sold: 25 },
 *     { day: 'Wed', price: 5, share: 100, sold: 28 },
 *   ],
 *   marks: [
 *     Line.create({ x: 'day', y: 'sold' }),
 *     Line.create({ axis: { x: 'x2' }, x: 'share', y: 'price' }),
 *   ],
 *   parts: [Panel.create({ join: Target.follow('x') })],
 * })
 * // A pointer on 'Tue' shows 'sold 25' and 'price 6'.
 * ```
 *
 * @param axis - The name of the axis with the positions.
 * @returns A join for `Panel.create`.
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
 *
 * @example
 * ```ts
 * import { Bar, Chart, Panel, Target } from '@wevm/sanguine'
 *
 * Chart.mount(document.body, {
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [Bar.create({ x: 'month', y: 'revenue' })],
 *   parts: [Panel.create({ trigger: Target.click })],
 * })
 * ```
 *
 * @param event - What the pointer does.
 * @param now - The position that the panel shows.
 * @param next - The position below the pointer.
 * @returns The position that the panel shows after the event.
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
 *
 * @example
 * ```ts
 * import { Arc, Chart, Mode, Panel, Target } from '@wevm/sanguine'
 *
 * Chart.mount(document.body, {
 *   data: [
 *     { method: 'Card', share: 62 },
 *     { method: 'Bank', share: 38 },
 *   ],
 *   marks: [Arc.create({ inner: 0.6, names: 'method', value: 'share' })],
 *   parts: [Panel.create({ mode: Mode.around, target: Target.onMark })],
 * })
 * // A pointer in the hole of the ring shows nothing.
 * ```
 *
 * @param stage - The chart on the page.
 * @param event - Where the pointer is.
 * @returns Whether a shape with a value lies below the pointer.
 */
export function onMark(stage: Chart.Stage, event: PointerEvent): boolean {
  return shapesAt(stage, event).some((at) => ownersOf(stage.scene, at)[0])
}

/**
 * Lets the plot answer, and not the whole card.
 *
 * @example
 * ```ts
 * import { Bar, Chart, Panel, Target } from '@wevm/sanguine'
 *
 * Chart.mount(document.body, {
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [Bar.create({ x: 'month', y: 'revenue' })],
 *   parts: [Panel.create({ target: Target.inPlot })],
 *   title: 'Revenue',
 * })
 * // A pointer on the title shows nothing.
 * ```
 *
 * @param stage - The chart on the page.
 * @param event - Where the pointer is.
 * @returns Whether the pointer lies between the axes.
 */
export function inPlot(stage: Chart.Stage, event: PointerEvent): boolean {
  const {
    plot: [left, top, across, down],
  } = stage.scene
  const [x, y] = placeOf(stage, event)
  return x >= left && x <= left + across && y >= top && y <= top + down
}

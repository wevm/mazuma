/** @module What answers a pointer in a panel. */
import type * as Chart from './Chart.js'
import { ownersOf } from './internal/owner.js'
import { placeOf, shapesAt } from './internal/pointer.js'

/** Returns whether a place answers a pointer, such as `Target.onMark`. */
export type Reach = (stage: Chart.Stage, event: PointerEvent) => boolean

/**
 * Lets a dot, a slice, or another shape answer alone, and not the space beside
 * it.
 *
 * @example
 * ```ts
 * import { Chart, Marks, Mode, Parts, Target } from 'mazuma'
 *
 * Chart.mount(document.body, {
 *   data: [
 *     { method: 'Card', share: 62 },
 *     { method: 'Bank', share: 38 },
 *   ],
 *   marks: [Marks.arc({ inner: 0.6, names: 'method', value: 'share' })],
 *   parts: [Parts.panel({ mode: Mode.around, target: Target.onMark })],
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
 * import { Chart, Marks, Parts, Target } from 'mazuma'
 *
 * Chart.mount(document.body, {
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [Marks.bar({ x: 'month', y: 'revenue' })],
 *   parts: [Parts.panel({ target: Target.inPlot })],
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

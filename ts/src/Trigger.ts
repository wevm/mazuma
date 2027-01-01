/** @module What opens a panel. */
import type * as Mode from './Mode.js'

/** Decides whether an event moves the panel, such as `Trigger.click`. */
export type Trigger = (
  event: PointerEvent,
  now: Mode.Target,
  next: Mode.Target,
) => Mode.Target

/**
 * Opens the panel with a click. A second click at the same place, a click
 * beside the chart, or the key Escape closes it.
 *
 * @example
 * ```ts
 * import { Chart, Marks, Parts, Trigger } from 'mazuma'
 *
 * Chart.mount(document.body, {
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [Marks.bar({ x: 'month', y: 'revenue' })],
 *   parts: [Parts.panel({ trigger: Trigger.click })],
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

/** @module What answers a pointer in a panel, and what opens it. */
import type { Stage } from './chart.js'
import { placeOf, shapesAt } from './internal/pointer.js'
import { ownersOf } from './internal/owner.js'
import type { Target } from './mode.js'

/**
 * Opens the panel with a click. A second click at the same place, a click beside the chart, or the
 * key Escape closes it.
 */
export function click(event: PointerEvent, now: Target, next: Target): Target {
  const { type } = event
  if (type !== 'pointerdown') return now
  return next[0] === now[0] && next[1] === now[1] ? [-1] : next
}

/** Lets a dot, a slice, or another shape answer alone, and not the space beside it. */
export function onMark(stage: Stage, event: PointerEvent): boolean {
  return shapesAt(stage, event).some((at) => ownersOf(stage.scene, at)[0])
}

/** Lets the plot answer, and not the whole card. */
export function inPlot(stage: Stage, event: PointerEvent): boolean {
  const {
    plot: [left, top, across, down],
  } = stage.scene
  const [x, y] = placeOf(stage, event)
  return x >= left && x <= left + across && y >= top && y <= top + down
}

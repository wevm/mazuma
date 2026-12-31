/** @module What answers a pointer in a panel, and what opens it. */
import { placeOf, shapesAt } from './internal/pointer.js'
import { ownersOf } from './internal/owner.js'
import type { Reach, Trigger } from './mode.js'

/**
 * Opens the panel with a click. A second click at the same place, a click beside the chart, or the
 * key Escape closes it.
 */
export const click: Trigger = ({ type }, now, next) => {
  if (type !== 'pointerdown') return now
  return next[0] === now[0] && next[1] === now[1] ? [-1] : next
}

/** Lets a dot, a slice, or another shape answer alone, and not the space beside it. */
export const onMark: Reach = (stage, event) =>
  shapesAt(stage, event).some((at) => ownersOf(stage.scene, at)[0])

/** Lets the plot answer, and not the whole card. */
export const inPlot: Reach = (stage, event) => {
  const {
    plot: [left, top, across, down],
  } = stage.scene
  const [x, y] = placeOf(stage, event)
  return x >= left && x <= left + across && y >= top && y <= top + down
}

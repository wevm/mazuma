/** @module Enlarges and moves the range with two fingers. */
import * as Explorer from './internal/explorer.js'
import * as Spans from './internal/spans.js'
import type { Pair } from './internal/types.js'

/** Two fingers at the start: their distance, the point between them, and the ranges. */
type Start = {
  readonly distance: number
  readonly goal: readonly Pair[]
  readonly middle: Spans.Point
}

/** The event of a pinch on a trackpad in Safari. */
type Squeeze = Event & {
  readonly clientX: number
  readonly clientY: number
  readonly scale: number
}

/** Keeps the values below two fingers in their place. One finger scrolls the page. */
export function pinch(explorer: Explorer.Explorer): (() => void) | void {
  let start: Start | undefined
  const end = () => {
    if (start) Explorer.release(explorer)
    start = undefined
  }
  const follow = (event: Event, distance: number, middle: Spans.Point) => {
    // The browser scrolls already, and this gesture belongs to the page.
    if (!event.cancelable || !explorer.axes[0]) return
    event.preventDefault()
    if (!start) {
      start = { distance, goal: explorer.goal, middle }
      Explorer.hold(explorer)
      explorer.stage.select?.(-1)
    }
    const factor = distance / start.distance
    Explorer.move(
      explorer,
      Spans.scale(explorer.axes, start.goal, factor, start.middle, middle),
    )
  }
  const touch = (event: TouchEvent) => {
    const [a, b, c] = [...event.touches].map((touch) =>
      Explorer.pointOf(explorer, touch),
    )
    if (!a || !b || c) return end()
    const distance = Math.max(Math.hypot(a[0] - b[0], a[1] - b[1]), 1)
    follow(event, distance, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])
  }
  for (const name of [
    'touchstart',
    'touchmove',
    'touchend',
    'touchcancel',
  ] as const)
    Explorer.on(explorer, name, touch)
  for (const name of ['pointerdown', 'pointermove'] as const)
    Explorer.on(
      explorer,
      name,
      (event) => start && event.stopImmediatePropagation(),
    )
  // Fingers on a screen send touches as well.
  if (!('ongesturestart' in window) || 'ontouchstart' in window) return
  const squeeze = (event: Event) => {
    const { scale } = event as Squeeze
    follow(event, scale, Explorer.pointOf(explorer, event as Squeeze))
    if (event.type === 'gestureend') end()
  }
  for (const name of ['gesturestart', 'gesturechange', 'gestureend'])
    Explorer.on(explorer, name as 'click', squeeze)
}

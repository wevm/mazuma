/** @module Enlarges and moves the range with a wheel or with a trackpad. */
import * as Explorer from './internal/explorer.js'
import * as Numbers from './internal/numbers.js'
import * as Spans from './internal/spans.js'

/** The time in milliseconds after which a wheel stands still. */
const pause = 200

/**
 * Enlarges the value below the pointer with Control or Command, and with a pinch on a trackpad. A
 * wheel to the side, or with Shift, moves the range. A plain wheel scrolls the page.
 */
export function wheel(explorer: Explorer.Explorer): (() => void) | void {
  /** The time of the last event that moved the range. */
  let last = -Infinity
  Explorer.on(explorer, 'wheel', (event) => {
    const { ctrlKey, deltaMode, metaKey, shiftKey, timeStamp } = event
    const { goal } = explorer
    // Some browsers count lines.
    const [dx, dy] = [event.deltaX, event.deltaY].map(
      (delta) => delta * (deltaMode ? 16 : 1),
    ) as [number, number]
    const isZoom = ctrlKey || metaKey
    const isAside = shiftKey || Math.abs(dx) > Math.abs(dy)
    if (
      !explorer.axes[0] ||
      (!isZoom && (!isAside || Explorer.isWhole(explorer)))
    )
      return
    // A pinch sends small steps, and they add up to its exact scale. A mouse sends large ones.
    const factor = isZoom ? Math.exp(Numbers.clamp(-dy / 100, -0.25, 0.25)) : 1
    const at: Spans.Point = isZoom
      ? Explorer.pointOf(explorer, event)
      : [dx || dy, 0]
    const next = Spans.scale(
      explorer.axes,
      goal,
      factor,
      at,
      isZoom ? at : [0, 0],
    )
    const isMoved = isZoom || !Explorer.isGoal(explorer, next)
    // The rest of a movement that reached the end does not go to the page, or to the history.
    if (!isMoved && timeStamp - last > pause) return
    last = timeStamp
    event.preventDefault()
    Explorer.move(explorer, next)
    Explorer.release(explorer, pause)
  })
}

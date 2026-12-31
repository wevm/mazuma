/** @module Changes the range with the keyboard. */
import * as Explorer from './internal/explorer.js'
import * as Spans from './internal/spans.js'
import * as Track from './internal/track.js'

/** How much one press changes the length of the range, and moves it. */
const factor = 1.5
const share = 0.2

/** The way of each arrow. */
const ways: Readonly<Record<string, Spans.Point>> = {
  ArrowDown: [0, -1],
  ArrowLeft: [1, 0],
  ArrowRight: [-1, 0],
  ArrowUp: [0, 1],
}

/**
 * Enlarges the range around the active value with `+`, and makes it longer with `-`. An arrow
 * with Shift moves it, and `0` shows all the data. It needs the part `keys`.
 */
export function shortcuts(explorer: Explorer.Explorer): (() => void) | void {
  const { stage } = explorer
  Explorer.on(explorer, 'keydown', (event) => {
    const { goal } = explorer
    const {
      isLevel,
      plot: [x, y, across, down],
      sources: [source],
    } = stage.scene
    const { altKey, ctrlKey, key, metaKey, shiftKey } = event
    if (altKey || ctrlKey || metaKey || !explorer.axes[0]) return
    const seconds = Explorer.timeOf(explorer, 'key')
    const way = shiftKey ? ways[key] : undefined
    const size = /^[+=]$/.test(key)
      ? factor
      : /^[-_]$/.test(key)
        ? 1 / factor
        : 0
    if (key === '0') Explorer.reset(explorer)
    else if (size) {
      // The active value stays in its place, and without one the middle of the plot does.
      const middle: [number, number] = [x + across / 2, y + down / 2]
      const { active } = explorer
      if (active !== undefined)
        middle[isLevel ? 1 : 0] = Track.px(source![0], active)
      Explorer.move(
        explorer,
        Spans.scale(explorer.axes, goal, size, middle),
        seconds,
      )
    } else if (way && !Explorer.isWhole(explorer)) {
      const to: Spans.Point = [across * way[0] * share, down * way[1] * share]
      Explorer.move(
        explorer,
        Spans.scale(explorer.axes, goal, 1, [0, 0], to),
        seconds,
      )
    } else return
    event.preventDefault()
    event.stopImmediatePropagation()
    Explorer.release(explorer)
    Explorer.say(explorer)
  })
}

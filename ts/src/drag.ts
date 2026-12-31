/** @module Enlarges the area of a drag, or moves the range with the pointer. */
import { nearest, straighten, zoomingOf } from './internal/cut.js'
import * as Explorer from './internal/explorer.js'
import * as Numbers from './internal/numbers.js'
import { fade } from './internal/paint.js'
import * as Spans from './internal/spans.js'
import { px } from './internal/track.js'
import type { Pair, Rect } from './internal/types.js'

/** A drag starts after this distance in pixels. A click has a shorter one. */
const slop = 4

type Point = Spans.Point

/** Returns the selected area, and its ranges. An axis that does not zoom keeps its whole side. */
function select(
  explorer: Explorer.Explorer,
  from: Point,
  to: Point,
): readonly [area: Rect, goal: readonly Pair[]] {
  const {
    axes,
    goal,
    stage: { scene },
  } = explorer
  const area = [...scene.plot] as [number, number, number, number]
  const ranges = axes.map((axis, i): Pair => {
    const { full, name, track } = axis
    const way = name < 'y' ? 0 : 1
    // A drag along one axis selects a part of that axis alone.
    if (axes[1] && Math.abs(to[way] - from[way]) < slop * 2) return goal[i]!
    const [start, length] = [area[way], area[way + 2]!]
    const { snap } = zoomingOf(scene)!.options
    const ends = [from, to].map((point) => {
      const at = Numbers.clamp(point[way], start, start + length)
      const value = Spans.valueAt(axis, goal[i]!, [at, at])
      if (!snap) return [at, value] as const
      const row = nearest(scene, track, straighten(track, value))
      return [px(track, row), Numbers.clamp(track.bend(row), ...full)] as const
    })
    const [low, high] = ends.sort(([a], [b]) => a - b) as unknown as readonly [
      Pair,
      Pair,
    ]
    area[way] = low[0]
    area[way + 2] = high[0] - low[0]
    const [least, most] = [low[1], high[1]].sort((a, b) => a - b) as [
      number,
      number,
    ]
    // Bars need space beside their middle, and it is not a part of the range.
    const pad = snap ? 0 : Spans.padOf(axis)
    return Spans.fit(axis, [least + pad, most - pad])
  })
  return [area, ranges]
}

function drags(isPan: boolean): Explorer.Control {
  return (explorer) => {
    const {
      layer,
      stage: { root },
    } = explorer
    const box = layer.appendChild(document.createElement('div'))
    box.style.cssText =
      'position:absolute;box-sizing:border-box;border:0 solid;border-width:0 1px'
    box.hidden = true
    let start:
      | { at: Point; goal: readonly Pair[]; isMoved?: boolean; isPan: boolean }
      | undefined
    /** Ends the drag. A canceled one returns to its start. */
    const end = (isCanceled: boolean, to?: Point) => {
      const own = start
      start = undefined
      removeEventListener('keydown', escape, true)
      box.hidden = true
      if (!own?.isMoved) return
      if (isCanceled)
        Explorer.move(explorer, own.goal, Explorer.timeOf(explorer))
      else if (to && !own.isPan) {
        const [[, , width, height], goal] = select(explorer, own.at, to)
        if (width >= slop && height >= slop)
          Explorer.move(explorer, goal, Explorer.timeOf(explorer))
      }
      Explorer.release(explorer)
    }
    const escape = ({ key }: KeyboardEvent) => key === 'Escape' && end(true)
    let isDragged = false
    Explorer.on(explorer, 'pointerdown', (event) => {
      isDragged = false
      // One finger reads the values and scrolls the page. Two fingers move the range.
      if (event.button || event.pointerType === 'touch' || !explorer.axes[0])
        return
      const at = Explorer.pointOf(explorer, event)
      start = { at, goal: explorer.goal, isPan: isPan !== event.shiftKey }
    })
    Explorer.on(explorer, 'pointermove', (event) => {
      if (!start) return
      const to = Explorer.pointOf(explorer, event)
      const { at, goal } = start
      // The button came up in another window, and that window has the event.
      if (!event.buttons) return end(false)
      if (!start.isMoved) {
        if (Math.hypot(to[0] - at[0], to[1] - at[1]) < slop) return
        start.isMoved = isDragged = true
        Explorer.hold(explorer)
        root.setPointerCapture(event.pointerId)
        addEventListener('keydown', escape, true)
        explorer.stage.select?.(-1)
      }
      event.stopImmediatePropagation()
      if (start.isPan)
        return Explorer.move(
          explorer,
          Spans.scale(explorer.axes, goal, 1, at, to),
        )
      const [[left, top, width, height]] = select(explorer, at, to)
      box.hidden = false
      Object.assign(box.style, {
        height: `${height}px`,
        left: `${left}px`,
        top: `${top}px`,
        width: `${width}px`,
      })
    })
    Explorer.on(explorer, 'pointerup', (event) =>
      end(false, Explorer.pointOf(explorer, event)),
    )
    Explorer.on(explorer, 'pointercancel', () => end(true))
    Explorer.on(explorer, 'click', (event) => {
      if (isDragged) event.stopImmediatePropagation()
    })
    return () => {
      const { quiet } = explorer.stage.scene.theme
      box.style.background = Explorer.colorOf(fade(quiet, 0.12))
      box.style.borderColor = Explorer.colorOf(quiet)
    }
  }
}

/** Enlarges the area of a drag. With Shift, the drag moves the range. */
export const drag: Explorer.Control = /*#__PURE__*/ drags(false)

/** Moves the range with a drag. With Shift, the drag enlarges its area. */
export const pan: Explorer.Control = /*#__PURE__*/ drags(true)

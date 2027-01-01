/** @module What a reader does to change the range of a chart that zooms. */
import type * as Scene from './Scene.js'
import { hold, place } from './internal/brush.js'
import { nearest, straighten, zoomingOf } from './internal/cut.js'
import type { Placer } from './internal/cut.js'
import * as Explorer from './internal/explorer.js'
import * as Numbers from './internal/numbers.js'
import { fade } from './internal/paint.js'
import * as Spans from './internal/spans.js'
import * as Track from './internal/track.js'

/**
 * Changes the range in one way, such as `Control.wheel`. It can return a
 * function that runs after each drawing.
 */
export type Control = (explorer: Explorer.Explorer) => (() => void) | void

/** Draws the whole axis below the plot, and lets a reader move the range. */
export type Brush = Placer & {
  /**
   * Moves the range with the handles, with the part between them, and with
   * keys.
   */
  readonly hold: Control
}

/**
 * Shows the whole axis below the plot, with a window over the visible part. The
 * part `Explore.create` lets a reader move it. A picture shows it too.
 *
 * @example
 * ```ts
 * import { Axes, Bar, Chart, Control, Explore } from '@wevm/sanguine'
 *
 * Chart.mount(document.body, {
 *   axes: Axes.zoom({ brush: Control.brush, range: ['Feb', 'Mar'] }),
 *   data: [
 *     { month: 'Jan', orders: 120 },
 *     { month: 'Feb', orders: 98 },
 *     { month: 'Mar', orders: 143 },
 *   ],
 *   marks: [Bar.create({ x: 'month', y: 'orders' })],
 *   parts: [Explore.create([])],
 * })
 * ```
 */
export const brush: Brush = { hold, place }

/** A drag starts after this distance in pixels. A click has a shorter one. */
const slop = 4

type Point = Spans.Point

/**
 * Enlarges the area of a drag. With Shift, the drag moves the range. Escape
 * stops it. One finger still scrolls the page.
 *
 * @example
 * ```ts
 * import { Axes, Chart, Control, Explore, Line } from '@wevm/sanguine'
 *
 * Chart.mount(document.body, {
 *   axes: Axes.zoom({ range: ['Feb', 'Mar'] }),
 *   data: [
 *     { month: 'Jan', orders: 120 },
 *     { month: 'Feb', orders: 98 },
 *     { month: 'Mar', orders: 143 },
 *   ],
 *   marks: [Line.create({ x: 'month', y: 'orders' })],
 *   parts: [Explore.create([Control.drag])],
 * })
 * ```
 */
export const drag: Control = /*#__PURE__*/ drags(false)

/**
 * Moves the range with a drag. With Shift, the drag enlarges its area. Escape
 * stops it. One finger still scrolls the page.
 *
 * @example
 * ```ts
 * import { Axes, Chart, Control, Explore, Line } from '@wevm/sanguine'
 *
 * Chart.mount(document.body, {
 *   axes: Axes.zoom({ range: ['Feb', 'Mar'] }),
 *   data: [
 *     { month: 'Jan', orders: 120 },
 *     { month: 'Feb', orders: 98 },
 *     { month: 'Mar', orders: 143 },
 *   ],
 *   marks: [Line.create({ x: 'month', y: 'orders' })],
 *   parts: [Explore.create([Control.pan])],
 * })
 * ```
 */
export const pan: Control = /*#__PURE__*/ drags(true)

/**
 * Two fingers at the start: their distance, the point between them, and the
 * ranges.
 */
type Start = {
  readonly distance: number
  readonly goal: readonly Scene.Pair[]
  readonly middle: Spans.Point
}

/** The event of a pinch on a trackpad in Safari. */
type Squeeze = Event & {
  readonly clientX: number
  readonly clientY: number
  readonly scale: number
}

/**
 * Keeps the values below two fingers in their place. One finger scrolls the
 * page.
 *
 * @example
 * ```ts
 * import { Axes, Chart, Control, Explore, Line } from '@wevm/sanguine'
 *
 * Chart.mount(document.body, {
 *   axes: Axes.zoom({ range: ['Feb', 'Mar'] }),
 *   data: [
 *     { month: 'Jan', orders: 120 },
 *     { month: 'Feb', orders: 98 },
 *     { month: 'Mar', orders: 143 },
 *   ],
 *   marks: [Line.create({ x: 'month', y: 'orders' })],
 *   parts: [Explore.create([Control.pinch])],
 * })
 * ```
 *
 * @param explorer - The range of the chart. `Explore.create` passes it.
 * @returns Nothing, because this control draws nothing.
 */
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

/**
 * Shows a button while a part of the data is hidden. It shows all the data
 * again. A double click does the same with each control.
 *
 * @example
 * ```ts
 * import { Axes, Bar, Chart, Control, Explore } from '@wevm/sanguine'
 *
 * Chart.mount(document.body, {
 *   axes: Axes.zoom({ range: ['Feb', 'Mar'] }),
 *   data: [
 *     { month: 'Jan', orders: 120 },
 *     { month: 'Feb', orders: 98 },
 *     { month: 'Mar', orders: 143 },
 *   ],
 *   marks: [Bar.create({ x: 'month', y: 'orders' })],
 *   parts: [Explore.create([Control.drag, Control.resetButton('All')])],
 * })
 * ```
 *
 * @param words - The words on the button. Without them, it says `Reset`.
 * @returns A control for `Explore.create`.
 */
export function resetButton(words = 'Reset'): Control {
  return (explorer) => {
    const { layer, stage } = explorer
    const button = layer.appendChild(document.createElement('button'))
    button.type = 'button'
    button.textContent = words
    button.onclick = () => {
      // The button leaves, and the keys stay in the chart. The slider shows a
      // value with its focus.
      stage.root.querySelector('input')?.focus({ preventScroll: true })
      stage.select?.(-1)
      Explorer.reset(explorer)
      Explorer.say(explorer)
    }
    return () => {
      const {
        plot: [left, top, across],
        theme,
        width,
      } = stage.scene
      const { background, font, label, quiet } = theme
      const pale = Explorer.colorOf(fade(quiet, 0.12))
      // The button lies beside the title, or in the corner of the plot when
      // nothing is above it.
      const [low, right] =
        top < 52 ? [top + 8, width - left - across + 8] : [17, 20]
      button.style.cssText =
        'position:absolute;pointer-events:auto;cursor:pointer;border:0;border-radius:99px;' +
        `padding:5px 12px;top:${low}px;right:${right}px;font:13px/18px ${font};` +
        `color:${Explorer.colorOf(label)};` +
        `background:linear-gradient(${pale},${pale}) ${Explorer.colorOf(background)}`
      button.hidden = Explorer.isWhole(explorer)
      if (button.hidden) button.style.display = 'none'
    }
  }
}

/** How much shorter one press of each key makes the range. */
const factors: Readonly<Record<string, number>> = {
  '+': 1.5,
  '-': 1 / 1.5,
  '=': 1.5,
  _: 1 / 1.5,
}

/** The part of the plot that one press of an arrow moves. */
const share = 0.2

/** The way of each arrow. */
const ways: Readonly<Record<string, Spans.Point>> = {
  ArrowDown: [0, -1],
  ArrowLeft: [1, 0],
  ArrowRight: [-1, 0],
  ArrowUp: [0, 1],
}

/**
 * Enlarges the range around the active value with `+`, and makes it longer with
 * `-`. An arrow with Shift moves it, and `0` shows all the data. It needs the
 * part `Keys.create`.
 *
 * @example
 * ```ts
 * import {
 *   Axes,
 *   Bar,
 *   Chart,
 *   Control,
 *   Explore,
 *   Keys,
 *   Tooltip,
 * } from '@wevm/sanguine'
 *
 * Chart.mount(document.body, {
 *   axes: Axes.zoom({ range: ['Feb', 'Mar'] }),
 *   data: [
 *     { month: 'Jan', orders: 120 },
 *     { month: 'Feb', orders: 98 },
 *     { month: 'Mar', orders: 143 },
 *   ],
 *   marks: [Bar.create({ x: 'month', y: 'orders' })],
 *   parts: [
 *     Tooltip.create(),
 *     Explore.create([Control.shortcuts]),
 *     Keys.create(),
 *   ],
 * })
 * ```
 *
 * @param explorer - The range of the chart. `Explore.create` passes it.
 * @returns Nothing, because this control draws nothing.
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
    const factor = factors[key]
    if (key === '0') Explorer.reset(explorer)
    else if (factor) {
      // The active value stays in its place, and without one the middle of the
      // plot does.
      const middle: [number, number] = [x + across / 2, y + down / 2]
      const { active } = explorer
      if (source && active !== undefined)
        middle[isLevel ? 1 : 0] = Track.px(source[0], active)
      Explorer.move(
        explorer,
        Spans.scale(explorer.axes, goal, factor, middle),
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

/** The time in milliseconds after which a wheel stands still. */
const pause = 200

/**
 * Enlarges the value below the pointer with Control or Command, and with a
 * pinch on a trackpad. A wheel to the side, or with Shift, moves the range. A
 * plain wheel scrolls the page.
 *
 * @example
 * ```ts
 * import { Axes, Bar, Chart, Control, Explore } from '@wevm/sanguine'
 *
 * Chart.mount(document.body, {
 *   axes: Axes.zoom({ range: ['Feb', 'Mar'] }),
 *   data: [
 *     { month: 'Jan', orders: 120 },
 *     { month: 'Feb', orders: 98 },
 *     { month: 'Mar', orders: 143 },
 *   ],
 *   marks: [Bar.create({ x: 'month', y: 'orders' })],
 *   parts: [Explore.create([Control.wheel])],
 * })
 * ```
 *
 * @param explorer - The range of the chart. `Explore.create` passes it.
 * @returns Nothing, because this control draws nothing.
 */
export function wheel(explorer: Explorer.Explorer): (() => void) | void {
  /** The time of the last event that moved the range. */
  let last = -Infinity
  Explorer.on(explorer, 'wheel', (event) => {
    const { ctrlKey, deltaMode, metaKey, shiftKey, timeStamp } = event
    const { goal } = explorer
    // Some browsers count lines.
    const line = deltaMode ? 16 : 1
    const [dx, dy] = [event.deltaX * line, event.deltaY * line]
    const isZoom = ctrlKey || metaKey
    const isAside = shiftKey || Math.abs(dx) > Math.abs(dy)
    if (
      !explorer.axes[0] ||
      (!isZoom && (!isAside || Explorer.isWhole(explorer)))
    )
      return
    // A pinch sends small steps, and they add up to its exact scale. A mouse
    // sends large ones.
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
    // The rest of a movement that reached the end does not go to the page, or
    // to the history.
    if (!isMoved && timeStamp - last > pause) return
    last = timeStamp
    event.preventDefault()
    Explorer.move(explorer, next)
    Explorer.release(explorer, pause)
  })
}

/**
 * Returns the selected area, and its ranges. An axis that does not zoom keeps
 * its whole side.
 */
function select(
  explorer: Explorer.Explorer,
  from: Point,
  to: Point,
): readonly [area: Scene.Rect, goal: readonly Scene.Pair[]] {
  const {
    axes,
    goal,
    stage: { scene },
  } = explorer
  const [x, y, width, height] = scene.plot
  const area: [number, number, number, number] = [x, y, width, height]
  const { snap } = zoomingOf(scene)?.options ?? {}
  const ranges = axes.map((axis, i): Scene.Pair => {
    const { full, name, track } = axis
    const range = goal[i] ?? full
    const [way, size] = name < 'y' ? ([0, 2] as const) : ([1, 3] as const)
    // A drag along one axis selects a part of that axis alone.
    if (axes[1] && Math.abs(to[way] - from[way]) < slop * 2) return range
    const [start, length] = [area[way], area[size]]
    /** Returns the pixel of a point, and its value. */
    const endOf = (point: Point): Scene.Pair => {
      const at = Numbers.clamp(point[way], start, start + length)
      const value = Spans.valueAt(axis, range, [at, at])
      if (!snap) return [at, value]
      const row = nearest(scene, track, straighten(track, value))
      return [Track.px(track, row), Numbers.clamp(track.bend(row), ...full)]
    }
    const [[a, first], [b, last]] = [endOf(from), endOf(to)]
    area[way] = Math.min(a, b)
    area[size] = Math.abs(b - a)
    // Bars need space beside their middle, and it is not a part of the range.
    const pad = snap ? 0 : Spans.padOf(axis)
    return Spans.fit(axis, [
      Math.min(first, last) + pad,
      Math.max(first, last) - pad,
    ])
  })
  return [area, ranges]
}

/** A drag on its way. */
type Drag = {
  readonly at: Point
  /** The ranges at its start. */
  readonly goal: readonly Scene.Pair[]
  /** Whether it is longer than a click. */
  isMoved?: boolean | undefined
  /** Whether it moves the range, and does not enlarge its area. */
  readonly isPan: boolean
}

/** Returns a control for drags. Shift turns `isPan` around. */
function drags(isPan: boolean): Control {
  return (explorer) => {
    const { layer, stage } = explorer
    const box = layer.appendChild(document.createElement('div'))
    box.style.cssText =
      'position:absolute;box-sizing:border-box;border:0 solid;border-width:0 1px'
    box.hidden = true
    let drag: Drag | undefined
    let isDragged = false
    /** Ends the drag. A canceled one returns to its start. */
    const end = (isCanceled: boolean, to?: Point) => {
      const own = drag
      drag = undefined
      removeEventListener('keydown', escape, true)
      box.hidden = true
      if (!own?.isMoved) return
      const goal = isCanceled ? own.goal : to && goalOf(explorer, own, to)
      if (goal) Explorer.move(explorer, goal, Explorer.timeOf(explorer))
      Explorer.release(explorer)
    }
    const escape = ({ key }: KeyboardEvent) => key === 'Escape' && end(true)
    Explorer.on(explorer, 'pointerdown', (event) => {
      isDragged = false
      // One finger reads the values and scrolls the page. Two fingers move the
      // range.
      if (event.button || event.pointerType === 'touch' || !explorer.axes[0])
        return
      const at = Explorer.pointOf(explorer, event)
      drag = { at, goal: explorer.goal, isPan: isPan !== event.shiftKey }
    })
    Explorer.on(explorer, 'pointermove', (event) => {
      if (!drag) return
      // The button came up in another window, and that window has the event.
      if (!event.buttons) return end(false)
      const to = Explorer.pointOf(explorer, event)
      const { at, goal } = drag
      if (!drag.isMoved) {
        if (Math.hypot(to[0] - at[0], to[1] - at[1]) < slop) return
        drag.isMoved = isDragged = true
        Explorer.hold(explorer)
        stage.root.setPointerCapture(event.pointerId)
        addEventListener('keydown', escape, true)
        stage.select?.(-1)
      }
      event.stopImmediatePropagation()
      if (drag.isPan)
        Explorer.move(explorer, Spans.scale(explorer.axes, goal, 1, at, to))
      else cover(box, select(explorer, at, to)[0])
    })
    Explorer.on(explorer, 'pointerup', (event) =>
      end(false, Explorer.pointOf(explorer, event)),
    )
    Explorer.on(explorer, 'pointercancel', () => end(true))
    Explorer.on(explorer, 'click', (event) => {
      if (isDragged) event.stopImmediatePropagation()
    })
    return () => {
      const { quiet } = stage.scene.theme
      box.style.background = Explorer.colorOf(fade(quiet, 0.12))
      box.style.borderColor = Explorer.colorOf(quiet)
    }
  }
}

/** Returns the ranges of the area that a drag selected. A thin one has none. */
function goalOf(
  explorer: Explorer.Explorer,
  drag: Drag,
  to: Point,
): readonly Scene.Pair[] | undefined {
  if (drag.isPan) return undefined
  const [[, , width, height], goal] = select(explorer, drag.at, to)
  return width >= slop && height >= slop ? goal : undefined
}

/** Shows an element over an area of the chart. */
function cover(element: HTMLElement, area: Scene.Rect): void {
  const [left, top, width, height] = area
  element.hidden = false
  Object.assign(element.style, {
    height: `${height}px`,
    left: `${left}px`,
    top: `${top}px`,
    width: `${width}px`,
  })
}

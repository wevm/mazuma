/** @module Turns a pointer, two fingers, a wheel, and keys into ranges. */
import * as Brush from './brush.js'
import * as Dom from './dom.js'
import * as Explorer from './explorer.js'
import type { Axis, Ends } from './range.js'
import * as Range from './range.js'
import { nearest } from './target.js'

/** The bits of `by`. `src/page/zoom.blood` writes them. */
const bits = { drag: 1, keys: 2, pinch: 4, wheel: 8 } as const

/** A place in pixels of the drawing. */
type Point = readonly [x: number, y: number]

type Drag = {
  readonly from: Point
  readonly goal: readonly Ends[]
  readonly handles: Ends
  readonly id: number
  isMoved: boolean
  readonly kind: 'end' | 'pan' | 'select' | 'start' | 'window'
}

/** Two fingers: their distance in pixels, the point between them, and the ranges at the start. */
type Pinch = { readonly distance: number; readonly goal: readonly Ends[]; readonly middle: Point }

type State = {
  drag?: Drag | undefined
  readonly explorer: Explorer.Explorer
  readonly parts: Brush.Parts
  pinch?: Pinch | undefined
  /** The time of the last wheel event that moved the range. */
  wheelAt: number
}

/** A drag starts after this distance in pixels. A click has a shorter one. */
const slop = 4
/** A wheel that reached the end of the data keeps the page still for this time in milliseconds. */
const pause = 200
/** How much one press of a key changes the length of the range, and moves it. */
const keyZoom = 1.5
const keyPan = 0.2

/** Returns the bits of the gestures. A chart can lose its zoom with new data. */
const byOf = (explorer: Explorer.Explorer) => Explorer.dataOf(explorer).zoom?.by ?? 0

/** Returns the pixels of the drawing below a pointer. */
function toDrawing(
  explorer: Explorer.Explorer,
  event: { clientX: number; clientY: number },
): Point {
  const box = explorer.root.getBoundingClientRect()
  const k = Explorer.dataOf(explorer).size[0] / box.width
  return [(event.clientX - box.left) * k, (event.clientY - box.top) * k]
}

/** Returns the place of a point between the ends of an axis, from 0 to 1. */
function toShare(explorer: Explorer.Explorer, axis: Axis, point: Point): number {
  const [from, to] = Explorer.dataOf(explorer).axes[axis.at]!.range
  return (point[axis.key === 'x' ? 0 : 1] - from) / (to - from)
}

/** Makes ranges `factor` times shorter, and moves the value below `from` to `to`. */
function scale(
  explorer: Explorer.Explorer,
  start: readonly Ends[],
  factor: number,
  from: Point,
  to: Point = from,
): readonly Ends[] {
  return explorer.axes.map((axis, i) => {
    const [low, high] = Range.toPlot(axis, start[i]!)
    const span = Dom.clamp((high - low) / factor, axis.least * axis.room + 1 - axis.room, 1)
    const value = low + toShare(explorer, axis, from) * (high - low)
    const next = value - toShare(explorer, axis, to) * span
    return Range.fromPlot(axis, [next, next + span])
  })
}

/** Moves the brush. A range that snaps takes the last row that each handle passed. */
function moveHandles(explorer: Explorer.Explorer, handles: Ends, seconds = 0): void {
  const axis = explorer.axes[0]!
  const last = axis.rows - 1
  const isStepped = !!Explorer.dataOf(explorer).zoom!.snap && last > 0
  const [low, high] = [Math.min(...handles), Math.max(...handles)]
  const snap = (share: number) => Math.floor(share * last + 1e-9) / last
  const ends: Ends = isStepped ? [snap(low), snap(high)] : Range.fit(axis, [low, high])
  Explorer.move(explorer, [ends, ...explorer.motion.goal.slice(1)], seconds)
  // The handles stay below the finger, and the rows change one by one.
  explorer.handles = isStepped ? handles : undefined
}

/** Follows a drag from its start. The value below the pointer stays there. */
function follow({ explorer, parts }: State, drag: Drag, point: Point): void {
  const { from, goal, handles, kind } = drag
  const data = Explorer.dataOf(explorer)
  if (kind === 'pan') return Explorer.move(explorer, scale(explorer, goal, 1, from, point))
  if (kind === 'select') return parts.select(toArea(explorer, from, point))
  const [, , width, , handle] = data.zoom!.brush!
  const shift = (point[0] - from[0]) / (width - handle)
  const way = Brush.isTurned(data, explorer.axes[0]!) ? -shift : shift
  const [first, last] = handles
  if (kind === 'start') moveHandles(explorer, [Dom.clamp(first + way, 0, 1), last])
  else if (kind === 'end') moveHandles(explorer, [first, Dom.clamp(last + way, 0, 1)])
  else {
    const own = Dom.clamp(way, -Math.min(first, last), 1 - Math.max(first, last))
    moveHandles(explorer, [first + own, last + own])
  }
  parts.paint()
}

/** Returns the position of the nearest row, for a range that starts and ends at a row. */
function settle(explorer: Explorer.Explorer, point: Point): Point {
  const { level, shared, stops, zoom } = Explorer.dataOf(explorer)
  if (!zoom!.snap || !shared) return point
  const side = level ? 0 : 1
  const row = stops[nearest(stops, (stop) => Math.abs(stop[side] - point[side]))]
  if (!row) return point
  return level ? [row[0], point[1]] : [point[0], row[1]]
}

/** Returns the selected part of the plot. An axis that does not zoom keeps its whole side. */
function toArea(
  explorer: Explorer.Explorer,
  start: Point,
  end: Point,
): [number, number, number, number] {
  const [x, y, width, height] = Explorer.dataOf(explorer).plot
  const [from, to] = [settle(explorer, start), settle(explorer, end)]
  const sides = [
    [x, x + width],
    [y, y + height],
  ] as const
  const isWide = Math.abs(to[0] - from[0]) >= slop * 2
  const isTall = Math.abs(to[1] - from[1]) >= slop * 2
  const [across, up] = sides.map(([least, most], i) => {
    const isOn = explorer.axes.some((axis) => axis.key === (i ? 'y' : 'x'))
    // A drag along one axis selects a part of that axis alone.
    if (!isOn || (explorer.axes.length > 1 && !(i ? isTall : isWide))) return [least, most]
    const [a, b] = [Dom.clamp(from[i]!, least, most), Dom.clamp(to[i]!, least, most)]
    return [Math.min(a, b), Math.max(a, b)]
  }) as [[number, number], [number, number]]
  return [across[0], up[0], across[1], up[1]]
}

/** Shows the selected part. */
function choose({ explorer, parts }: State, from: Point, to: Point): void {
  parts.select()
  const [x, y, right, low] = toArea(explorer, from, to)
  const data = Explorer.dataOf(explorer)
  const [, , width, height] = data.plot
  if (right - x < slop || low - y < slop) return
  const goal = explorer.axes.map((axis, i): Ends => {
    const isWhole = axis.key === 'x' ? right - x >= width : low - y >= height
    if (isWhole) return explorer.motion.goal[i]!
    const [first, last] = Range.toPlot(axis, explorer.motion.goal[i]!)
    const shares = [toShare(explorer, axis, [x, y]), toShare(explorer, axis, [right, low])]
    const ends = [Math.min(...shares), Math.max(...shares)].map(
      (share) => first + share * (last - first),
    ) as [number, number]
    // A row lies in the middle of its space, and the range names the row.
    const { room } = axis
    const rows = ends.map((end) => (end - (1 - room) / 2) / room) as [number, number]
    return data.zoom!.snap && data.shared ? Range.fit(axis, rows) : Range.fromPlot(axis, ends)
  })
  Explorer.move(explorer, goal, Explorer.dataOf(explorer).motion[0])
}

function reset(explorer: Explorer.Explorer): void {
  const whole = explorer.axes.map(() => [0, 1] as const)
  Explorer.move(explorer, whole, Explorer.dataOf(explorer).motion[0])
}

/** Starts a drag of a mouse, a pen, or a finger on the brush. */
function press(state: State, event: PointerEvent): void {
  const { explorer, parts } = state
  const { grips, track } = parts
  const node = event.target as HTMLElement
  if (event.button || state.drag || !explorer.axes.length || parts.reset.contains(node)) return
  const place = grips.indexOf(node)
  const isTrack = place < 0 && track.contains(node)
  const from = toDrawing(explorer, event)
  const { pan } = Explorer.dataOf(explorer).zoom!
  const isPlot = place < 0 && !isTrack
  // One finger reads the values and scrolls the page. Two fingers move the range.
  if (isPlot && (event.pointerType === 'touch' || !(byOf(explorer) & bits.drag))) return
  const isPan = !!pan !== event.shiftKey
  const kind = isPlot ? (isPan ? 'pan' : 'select') : isTrack ? 'window' : place ? 'end' : 'start'
  if (isTrack) center(explorer, from)
  const handles = Explorer.handlesOf(explorer)
  const { goal } = explorer.motion
  state.drag = { from, goal, handles, id: event.pointerId, isMoved: !isPlot, kind }
  if (isPlot) return
  Explorer.hold(explorer)
  explorer.root.setPointerCapture(event.pointerId)
  event.stopImmediatePropagation()
}

/** Moves the window below a pointer that pressed the track beside it. */
function center(explorer: Explorer.Explorer, [at]: Point): void {
  const data = Explorer.dataOf(explorer)
  const [x, , width, , handle] = data.zoom!.brush!
  const px = (at - x - handle / 2) / (width - handle)
  const share = Brush.isTurned(data, explorer.axes[0]!) ? 1 - px : px
  const handles = Explorer.handlesOf(explorer)
  const [low, high] = [Math.min(...handles), Math.max(...handles)]
  if (share >= low - 0.01 && share <= high + 0.01) return
  const start = Dom.clamp(share - (high - low) / 2, 0, 1 - (high - low))
  moveHandles(explorer, [start, start + high - low], data.motion[0])
}

function drag(state: State, event: PointerEvent): void {
  const { explorer } = state
  const { drag } = state
  if (state.pinch) return event.stopImmediatePropagation()
  if (!drag || drag.id !== event.pointerId) return
  // The button came up in another window, and that window has the event.
  if (!event.buttons) {
    event.stopImmediatePropagation()
    drop(state, undefined, false)
    if (explorer.root.hasPointerCapture(event.pointerId))
      explorer.root.releasePointerCapture(event.pointerId)
    return
  }
  const point = toDrawing(explorer, event)
  if (!drag.isMoved) {
    if (Math.hypot(point[0] - drag.from[0], point[1] - drag.from[1]) < slop) return
    drag.isMoved = true
    Explorer.hold(explorer)
    explorer.root.setPointerCapture(event.pointerId)
    explorer.client.select(null)
  }
  event.stopImmediatePropagation()
  follow(state, drag, point)
}

/** Ends a drag. A canceled one returns to its start. */
function drop(state: State, event?: PointerEvent, isCanceled = !event): void {
  const { explorer, parts } = state
  const { drag } = state
  if (!drag || (event && drag.id !== event.pointerId)) return
  state.drag = undefined
  if (!drag.isMoved) return
  parts.select()
  if (isCanceled) Explorer.move(explorer, drag.goal, Explorer.dataOf(explorer).motion[0])
  else if (event && drag.kind === 'select') choose(state, drag.from, toDrawing(explorer, event))
  Explorer.release(explorer)
}

/**
 * Reads a wheel. A plain wheel always scrolls the page. With Control or Command, it zooms, and a
 * pinch on a trackpad arrives in the same way. A wheel to the side moves an enlarged range.
 */
function turn(state: State, event: WheelEvent): void {
  const { explorer } = state
  const { ctrlKey, deltaMode, metaKey, shiftKey } = event
  if (!explorer.axes.length) return
  const isZoom = (ctrlKey || metaKey) && byOf(explorer) & (bits.wheel | (ctrlKey ? bits.pinch : 0))
  const point = toDrawing(explorer, event)
  // Some browsers count lines.
  const [dx, dy] = [event.deltaX, event.deltaY].map((delta) => delta * (deltaMode ? 16 : 1)) as [
    number,
    number,
  ]
  if (isZoom) {
    event.preventDefault()
    // A pinch sends small steps, and they add up to its exact scale. A mouse sends large ones.
    const factor = Math.exp(Dom.clamp(-dy / 100, -0.25, 0.25))
    Explorer.move(explorer, scale(explorer, explorer.motion.goal, factor, point))
    return Explorer.release(explorer, pause)
  }
  const isAside = shiftKey || Math.abs(dx) > Math.abs(dy)
  if (ctrlKey || metaKey || !isAside || !(byOf(explorer) & bits.wheel)) return
  if (Explorer.isWhole(explorer)) return
  const way = shiftKey && !dx ? dy : dx
  const next = scale(explorer, explorer.motion.goal, 1, [way, 0], [0, 0])
  const isMoved = next.some((ends, i) => Math.abs(ends[0] - explorer.motion.goal[i]![0]) > 1e-9)
  // The rest of the same movement does not go to the page, or to the history of the browser.
  if (isMoved) state.wheelAt = event.timeStamp
  else if (event.timeStamp - state.wheelAt > pause) return
  else state.wheelAt = event.timeStamp
  event.preventDefault()
  Explorer.move(explorer, next)
  Explorer.release(explorer, pause)
}

/** Follows two fingers. The values below them stay there. */
function pinch(state: State, event: TouchEvent): void {
  const { explorer } = state
  const { touches } = event
  if (touches.length !== 2 || !(byOf(explorer) & bits.pinch) || !explorer.axes.length) {
    if (state.pinch) Explorer.release(explorer)
    state.pinch = undefined
    return
  }
  // The browser scrolls already, and this gesture belongs to the page.
  if (!event.cancelable) return
  event.preventDefault()
  const [a, b] = [toDrawing(explorer, touches[0]!), toDrawing(explorer, touches[1]!)]
  const distance = Math.max(Math.hypot(a[0] - b[0], a[1] - b[1]), 1)
  const middle: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  if (!state.pinch) {
    state.drag = undefined
    state.pinch = { distance, goal: explorer.motion.goal, middle }
    Explorer.hold(explorer)
    return explorer.client.select(null)
  }
  const { goal, middle: from } = state.pinch
  Explorer.move(explorer, scale(explorer, goal, distance / state.pinch.distance, from, middle))
}

/** Follows a pinch on a trackpad in Safari. It sends events of its own. */
function squeeze(state: State, event: Event): void {
  const { explorer } = state
  const { scale: factor, clientX, clientY } = event as Event & {
    readonly clientX: number
    readonly clientY: number
    readonly scale: number
  }
  // Fingers on a screen send touches as well.
  if ('ontouchstart' in window || !(byOf(explorer) & bits.pinch) || !explorer.axes.length) return
  event.preventDefault()
  const middle = toDrawing(explorer, { clientX, clientY })
  const { goal } = explorer.motion
  if (event.type === 'gesturestart') state.pinch = { distance: 1, goal, middle }
  if (!state.pinch) return
  Explorer.hold(explorer)
  if (event.type !== 'gestureend')
    return Explorer.move(explorer, scale(explorer, state.pinch.goal, factor, middle))
  state.pinch = undefined
  Explorer.release(explorer)
}

/** Moves one handle with a key. It returns whether the key has a meaning. */
function slide(state: State, place: number, key: string): boolean {
  const { explorer } = state
  const axis = explorer.axes[0]!
  const steps: Record<string, number> = {
    ArrowDown: -1,
    ArrowLeft: -1,
    ArrowRight: 1,
    ArrowUp: 1,
    End: 1e9,
    Home: -1e9,
    PageDown: -10,
    PageUp: 10,
  }
  const step = steps[key]
  if (!step) return false
  const count = axis.rows - 1
  const size = count > 0 ? 1 / count : Math.max(axis.least, 0.01)
  const handles = Explorer.handlesOf(explorer)
  const other = handles[1 - place]!
  const isLow = place ? handles[1] < handles[0] : handles[0] <= handles[1]
  // The handles never pass each other. A finger can leave the other one between two names.
  const near = isLow ? Math.ceil(other * count - 1e-9) - 1 : Math.floor(other * count + 1e-9) + 1
  const edge = count > 0 ? near / count : isLow ? other - axis.least : other + axis.least
  const [least, most] = isLow ? [0, edge] : [edge, 1]
  // A key counts from the row that is there, and not from the place of the handle.
  const own = explorer.motion.goal[0]![isLow ? 0 : 1]
  if (least <= most) {
    const next = Dom.clamp(own + step * size, least, most)
    moveHandles(explorer, place ? [other, next] : [next, other])
  }
  Explorer.release(explorer)
  state.parts.paint()
  state.parts.say()
  return true
}

/** Reads a key of the chart, and returns whether the key has a meaning. */
function type(state: State, event: KeyboardEvent): boolean {
  const { explorer } = state
  const { key, shiftKey } = event
  if (!(byOf(explorer) & bits.keys) || !explorer.axes.length) return false
  const { motion, plot, stops } = Explorer.dataOf(explorer)
  // The active value stays in its place, and without one the middle of the plot does.
  const { index = -1 } = explorer.client.active() ?? {}
  const [x, y] = stops[index] ?? [plot[0] + plot[2] / 2, plot[1] + plot[3] / 2]
  const middle: Point = [x, y]
  const factor = /^[+=]$/.test(key) ? keyZoom : /^[-_]$/.test(key) ? 1 / keyZoom : 0
  const { goal } = explorer.motion
  if (factor) Explorer.move(explorer, scale(explorer, goal, factor, middle), motion[1])
  else if (key === '0') reset(explorer)
  else if (shiftKey && key.startsWith('Arrow') && !Explorer.isWhole(explorer)) {
    const dx = key === 'ArrowRight' ? -1 : key === 'ArrowLeft' ? 1 : 0
    const dy = key === 'ArrowUp' ? 1 : key === 'ArrowDown' ? -1 : 0
    const to: Point = [plot[2] * dx * keyPan, plot[3] * dy * keyPan]
    Explorer.move(explorer, scale(explorer, explorer.motion.goal, 1, [0, 0], to), motion[1])
  } else return false
  Explorer.release(explorer)
  state.parts.say()
  return true
}

/** Reads a key of the chart or of one of its controls. The tooltip gets the keys that are left. */
function strike(state: State, event: KeyboardEvent): void {
  const { explorer, parts } = state
  if (event.ctrlKey || event.metaKey || event.altKey) return
  if (event.key === 'Escape' && state.drag?.isMoved) {
    drop(state)
    return event.stopImmediatePropagation()
  }
  const place = parts.grips.indexOf(event.target as HTMLElement)
  const isOwn = event.target !== explorer.root
  const isRead = place < 0 ? !isOwn && type(state, event) : slide(state, place, event.key)
  if (isRead) event.preventDefault()
  if (isRead || isOwn) event.stopImmediatePropagation()
}

/** Listens to the chart before the tooltip does. */
export function create(explorer: Explorer.Explorer): Brush.Parts {
  const { root } = explorer
  const parts = Brush.create(explorer)
  const state: State = { explorer, parts, wheelAt: 0 }
  const listeners = new AbortController()
  const on = (names: string, run: (event: never) => void) => {
    const options = { capture: true, passive: false, signal: listeners.signal }
    for (const name of names.split(' '))
      root.addEventListener(name, run as unknown as EventListener, options)
  }
  let isDragged = false
  const isControl = ({ target }: Event) =>
    parts.track.contains(target as Node) || parts.reset.contains(target as Node)
  on('pointerdown', (event: PointerEvent) => {
    isDragged = false
    press(state, event)
    if (isControl(event)) event.stopImmediatePropagation()
  })
  on('pointermove', (event: PointerEvent) => {
    drag(state, event)
    // The brush is no part of the plot, so no tooltip belongs to it.
    if (!isControl(event)) return
    explorer.client.select(null)
    event.stopImmediatePropagation()
  })
  on('pointerup', (event: PointerEvent) => {
    isDragged = !!state.drag?.isMoved
    drop(state, event)
  })
  on('pointercancel', () => drop(state))
  on('lostpointercapture', () => drop(state, undefined, false))
  on('click', (event: MouseEvent) => {
    const isReset = parts.reset.contains(event.target as Node)
    if (isReset) {
      root.focus({ preventScroll: true })
      reset(explorer)
      Explorer.release(explorer)
      parts.say()
    }
    if (isDragged || isControl(event)) event.stopImmediatePropagation()
  })
  on('dblclick', () => {
    if (!byOf(explorer)) return
    reset(explorer)
    Explorer.release(explorer)
  })
  on('keydown', (event: KeyboardEvent) => strike(state, event))
  on('wheel', (event: WheelEvent) => turn(state, event))
  const track = (event: TouchEvent) => pinch(state, event)
  on('touchstart', (event: TouchEvent) => {
    const options = { passive: false, signal: listeners.signal }
    // A touch stays with its first element. That one is a mark, and the first frame removes it.
    for (const name of ['touchmove', 'touchend', 'touchcancel'] as const)
      (event.target as HTMLElement).addEventListener(name, track, options)
    track(event)
  })
  on('gesturestart gesturechange gestureend', (event: Event) => squeeze(state, event))
  return {
    ...parts,
    destroy() {
      listeners.abort()
      parts.destroy()
    },
  }
}

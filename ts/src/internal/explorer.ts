/**
 * @module Moves the range of a chart on a page. The chart draws each frame,
 * because its labels and its other axes depend on the range.
 */
import type * as Chart from '../Chart.js'
import type * as Scene from '../Scene.js'
import type * as Theme from '../Theme.js'
import { endsOf, settle, straighten, zoomingOf } from './cut.js'
import type { View } from './cut.js'
import * as Numbers from './numbers.js'
import { play, thin } from './play.js'
import * as Spans from './spans.js'

/**
 * What moves the range. Each range counts in units of its axis, in the space
 * where the axis is straight.
 */
export type Explorer = {
  /**
   * The position that a reader points at, and the one before a gesture. A frame
   * shows none.
   */
  active?: number | undefined
  row?: number | undefined
  /** The axes of the last drawing. An axis with one position has no range. */
  axes: readonly Scene.Zoomed[]
  /**
   * The ranges of this gesture. The application knows them, and can send them
   * back late.
   */
  echoes: string[]
  frame: number
  /** The ranges at the end of the way. */
  goal: readonly Scene.Pair[]
  /**
   * Where the handles of the brush are, when the range snaps to other places.
   */
  handles?: Scene.Pair | undefined
  /** Whether the picture is a frame, and not yet the last one. */
  isBusy: boolean
  /** Whether another chart moves this one. */
  isFollowing: boolean
  /** Whether a finger or a pointer holds the chart. */
  isHeld: boolean
  /** The time of the last frame. */
  last: number
  /** The element that holds the controls. */
  readonly layer: HTMLElement
  /** The ranges on the page. */
  position: readonly Scene.Pair[]
  /** The range that the application asked for. */
  preset?: string | undefined
  /** The rate of the springs, in radians for each second. */
  rate: number
  readonly onZoom?: ((visible: Chart.Visible) => void) | undefined
  /** The last range that the application knows. */
  said: string
  /** The ends of the other axes on the page. */
  shown: Readonly<Record<string, Scene.Pair>>
  /** The speed of both ends of each range. A range at rest has none. */
  speed: readonly (readonly number[])[]
  readonly stage: Chart.Stage
  timer?: ReturnType<typeof setTimeout> | undefined
  view?: View | undefined
  /** Speaks to a screen reader. */
  readonly voice: HTMLElement
}

/** The number of ranges that an application can send back late. */
const echoesMax = 32

/** Returns the seconds that a motion after a pointer or after a key takes. */
export function timeOf(
  explorer: Explorer,
  kind: 'key' | 'pointer' = 'pointer',
): number {
  const { stage } = explorer
  return stage.scene.theme.sizes?.motion?.[kind] ?? (kind === 'key' ? 0.1 : 0.2)
}

/** Returns a color for the style of an element. */
export function colorOf(paint: Theme.Paint): string {
  const [light, dark] = paint
  return `light-dark(${light},${dark})`
}

/** Returns the place of a pointer on the chart. */
export function pointOf(
  explorer: Explorer,
  event: { clientX: number; clientY: number },
): Spans.Point {
  const {
    stage: { root },
  } = explorer
  const { clientX, clientY } = event
  const { left, top } = root.getBoundingClientRect()
  return [clientX - left, clientY - top]
}

/**
 * Listens to the chart before the tooltip does. The controls in the layer
 * listen by themselves.
 */
export function on<name extends keyof HTMLElementEventMap>(
  explorer: Explorer,
  name: name,
  run: (event: HTMLElementEventMap[name]) => void,
): void {
  const {
    layer,
    stage: { root },
  } = explorer
  const listen = (event: HTMLElementEventMap[name]) => {
    if (layer.isConnected && !layer.contains(event.target as Node)) run(event)
  }
  root.addEventListener(name, listen, { capture: true, passive: false })
}

/**
 * Returns whether the chart is already on its way to these ranges. An axis
 * without a range shows all of its data.
 */
export function isGoal(
  explorer: Explorer,
  ranges: readonly Scene.Pair[],
): boolean {
  const { axes, goal } = explorer
  return axes.every(({ full }, i) =>
    (ranges[i] ?? full).every((end, side) =>
      Spans.isNear(end, goal[i]?.[side] ?? end, full),
    ),
  )
}

/**
 * Returns whether the chart shows all of its data, now or at the end of its
 * way.
 */
export function isWhole(explorer: Explorer): boolean {
  return isGoal(explorer, [])
}

/** Moves to new ranges. `seconds` is the time of the way, and 0 jumps. */
export function move(
  explorer: Explorer,
  goal: readonly Scene.Pair[],
  seconds = 0,
  handles?: Scene.Pair,
): void {
  const { axes, stage } = explorer
  explorer.isFollowing = false
  if (!axes[0] || (isGoal(explorer, goal) && !handles)) return
  if (!explorer.isBusy) {
    explorer.isBusy = true
    explorer.row = explorer.active
    explorer.last = performance.now()
    explorer.shown = stage.scene.zoom?.goals ?? {}
  }
  explorer.handles = handles
  if (!seconds || isStill()) rest(explorer, goal)
  else Object.assign(explorer, { goal, rate: (2 * Math.PI) / seconds })
  wake(explorer)
}

/** Shows all the data. */
export function reset(explorer: Explorer, seconds = timeOf(explorer)): void {
  return move(
    explorer,
    explorer.axes.map(({ full }) => full),
    seconds,
  )
}

/** Keeps the frames simple until `release`. */
export function hold(explorer: Explorer): void {
  clearTimeout(explorer.timer)
  explorer.isHeld = true
}

/**
 * Ends a gesture, after a time in milliseconds. The chart then draws with all
 * of its values.
 */
export function release(explorer: Explorer, delay = 0): void {
  clearTimeout(explorer.timer)
  explorer.isHeld = delay > 0
  if (delay) explorer.timer = setTimeout(() => release(explorer), delay)
  else if (explorer.isBusy) wake(explorer)
}

/**
 * Returns the visible part of the chart, or `undefined` for a chart without
 * zoom.
 */
export function describe(explorer: Explorer): Chart.Visible | undefined {
  const { isBusy, position, stage } = explorer
  if (!stage.scene.zoom) return undefined
  return {
    ...valuesOf(explorer, position),
    isMoving: isBusy,
    isZoomed: !isWhole(explorer),
  }
}

/** Tells a screen reader about the range at the end of the way. */
export function say(explorer: Explorer): void {
  const { axes, goal, voice } = explorer
  const ranges = axes.map((axis, i) =>
    (goal[i] ?? axis.full).map((end) => Spans.nameOf(axis, end)).join(' – '),
  )
  voice.textContent = ranges.join(', ')
}

/**
 * Reads the axes of a new drawing. The range of the reader stays when the data
 * changes.
 */
export function renew(explorer: Explorer): void {
  const {
    axes: before,
    frame,
    goal,
    isBusy,
    position,
    stage: { scene },
    view,
  } = explorer
  const zoom = zoomingOf(scene)
  const axes = axesOf(scene).map((own) => Spans.straightOf(own))
  const ranges = axes.map(({ range }) => range)
  explorer.axes = axes
  if (zoom?.view === view) {
    // At rest, the chart decides. It can move the ends to rows.
    if (!isBusy) rest(explorer, ranges)
    return
  }
  const preset = JSON.stringify(zoom?.options.range)
  const isNew = preset !== explorer.preset && !isEcho(explorer, ranges)
  explorer.preset = preset
  // A handle has no place on another axis.
  if (String(axes[0]?.full) !== String(before[0]?.full))
    explorer.handles = undefined
  const namesOf = (all: readonly Scene.Zoomed[]) =>
    all.map(({ name }) => name).join()
  const isKnown = namesOf(axes) === namesOf(before)
  if (isNew || !view || !isKnown || !axes[0]) {
    cancelAnimationFrame(frame)
    Object.assign(explorer, {
      frame: 0,
      handles: undefined,
      isBusy: false,
      view: zoom?.view,
    })
    rest(explorer, ranges)
    return
  }
  const keep = (all: readonly Scene.Pair[]) =>
    axes.map((axis, i) => {
      const { full } = axis
      // An end of the data stays the end of the data.
      const own = Spans.both(all[i] ?? full, (end, side) =>
        end === before[i]?.full[side] ? full[side] : end,
      )
      return Spans.fit(axis, own)
    })
  Object.assign(explorer, { goal: keep(goal), position: keep(position) })
  draw(explorer)
}

/** Moves to a range of the application, or of another chart. */
export function seek(
  explorer: Explorer,
  range: Chart.Range | null,
  isMoving?: boolean,
): void {
  const {
    stage: { scene },
  } = explorer
  const goal = axesOf(scene).map((axis, i): Scene.Pair => {
    const ends = endsOf(range, axis.name)
    const old = explorer.goal[i]
    // An axis that the range leaves out stays.
    if (range && !ends && old) return old
    return Spans.straightOf({
      ...axis,
      range: settle(scene, axis, false, ends),
    }).range
  })
  if (isMoving === undefined) {
    if (!isEcho(explorer, goal)) move(explorer, goal, timeOf(explorer))
    return
  }
  move(explorer, goal)
  explorer.isFollowing = true
  // The other chart can leave the page in the middle of a gesture, so the wait
  // has an end.
  if (explorer.isBusy) release(explorer, isMoving ? 300 : 0)
}

/** Returns the axes with a range. An axis with one position has none. */
function axesOf(scene: Scene.Scene): readonly Scene.Zoomed[] {
  const { zoom } = scene
  return (zoom?.axes ?? []).filter(({ full: [first, last] }) => last > first)
}

function isStill(): boolean {
  return matchMedia('(prefers-reduced-motion:reduce)').matches
}

/** Puts the ranges at their goal. */
function rest(explorer: Explorer, goal: readonly Scene.Pair[]) {
  return Object.assign(explorer, { goal, position: goal, speed: [] })
}

function wake(explorer: Explorer): void {
  explorer.frame ||= requestAnimationFrame((now) => step(explorer, now))
}

/** Moves everything by one step, and draws a frame. */
function step(explorer: Explorer, now: number): void {
  explorer.frame = 0
  if (!explorer.layer.isConnected) return
  const seconds = Numbers.clamp((now - explorer.last) / 1000, 0, 0.05)
  explorer.last = now
  const isGliding = glide(explorer, seconds)
  draw(explorer)
  if (follow(explorer, seconds) || isGliding) wake(explorer)
  else if (!explorer.isHeld) {
    explorer.isBusy = false
    draw(explorer)
    // The application can send the last range back after the next gesture
    // begins.
    explorer.echoes = explorer.echoes.slice(-1)
  }
  tell(explorer)
}

/** Draws the ranges on the page. */
function draw(explorer: Explorer): void {
  const { axes, handles, isBusy, position, shown, stage } = explorer
  const player = { play, thin }
  const range = rangeOf(axes, position, ({ full, track }, end, side) =>
    // An open end follows the data when rows arrive.
    Spans.isNear(end, full[side], full) ? null : straighten(track, end),
  )
  explorer.view = isBusy
    ? { handles, player, range, shown }
    : { handles, range }
  stage.draw(zoomingOf(stage.scene)?.show(explorer.view))
}

/**
 * Moves the ranges as critically damped springs. It returns whether they still
 * move.
 */
function glide(explorer: Explorer, seconds: number): boolean {
  const { axes, goal, position, rate, speed } = explorer
  const decay = Math.exp(-rate * seconds)
  let isMoving = false
  const next = axes.map(({ full }, i) => {
    const ends = goal[i] ?? full
    return Spans.both(ends, (end, side) => {
      const pace = speed[i]?.[side] ?? 0
      const away = (position[i]?.[side] ?? end) - end
      const push = pace + rate * away
      const far = (away + push * seconds) * decay
      if (
        Math.abs(far) < (ends[1] - ends[0]) * 1e-4 ||
        Spans.isNear(far, 0, full)
      )
        return [end, 0] as const
      isMoving = true
      return [end + far, (pace - rate * push * seconds) * decay] as const
    })
  })
  Object.assign(explorer, {
    position: next.map((ends) => ends.map(([at]) => at)),
    speed: next.map((ends) => ends.map(([, pace]) => pace)),
  })
  return isMoving
}

/**
 * Moves the other axes closer to the ends that fit the visible rows. Their goal
 * changes with each frame, so a share of the way replaces a spring. It returns
 * whether they still move.
 */
function follow(explorer: Explorer, seconds: number): boolean {
  const { shown, stage } = explorer
  const share = isStill()
    ? 1
    : 1 - Math.exp((-2 * Math.PI * seconds) / timeOf(explorer))
  let isMoving = false
  explorer.shown = Object.fromEntries(
    Object.entries(stage.scene.zoom?.goals ?? {}).map(([name, ends]) => {
      const near = (ends[1] - ends[0]) * 2e-3
      const next = Spans.both(ends, (end, side) => {
        const at = shown[name]?.[side] ?? end
        if (share === 1 || Math.abs(at - end) < near) return end
        isMoving = true
        return at + (end - at) * share
      })
      return [name, next]
    }),
  )
  return isMoving
}

/** Returns ranges as an application reads them. */
function valuesOf(
  explorer: Explorer,
  ends: readonly Scene.Pair[],
): Pick<Chart.Visible, 'x' | 'y'> {
  const { axes, stage } = explorer
  const { snap } = zoomingOf(stage.scene)?.options ?? {}
  return rangeOf(axes, ends, ({ track }, end) =>
    snap && track.scale.isBand ? Math.round(end) : straighten(track, end),
  )
}

/** Returns both ends of each range by the direction of its axis. */
function rangeOf<end>(
  axes: readonly Scene.Zoomed[],
  ranges: readonly Scene.Pair[],
  change: (axis: Scene.Zoomed, end: number, side: 0 | 1) => end,
): { readonly x?: readonly [end, end]; readonly y?: readonly [end, end] } {
  return Object.fromEntries(
    axes.map((axis, i) => [
      axis.name[0],
      Spans.both(ranges[i] ?? axis.full, (end, side) =>
        change(axis, end, side),
      ),
    ]),
  )
}

/** Tells the application and the linked charts about a new range. */
function tell(explorer: Explorer): void {
  const { echoes, isFollowing, onZoom, position, stage } = explorer
  const visible = describe(explorer)
  const text = JSON.stringify(visible)
  if (!visible || text === explorer.said) return
  explorer.said = text
  if (echoes.push(JSON.stringify(valuesOf(explorer, position))) > echoesMax)
    echoes.shift()
  onZoom?.(visible)
  if (!isFollowing) stage.zoomed?.(visible)
}

/** Returns whether the application sends back a range of this gesture. */
function isEcho(explorer: Explorer, ends: readonly Scene.Pair[]): boolean {
  return (
    explorer.isBusy &&
    explorer.echoes.includes(JSON.stringify(valuesOf(explorer, ends)))
  )
}

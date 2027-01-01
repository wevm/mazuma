/** @module The whole axis below the plot, with a window that a reader moves. */
import type * as Control from '../Control.js'
import type * as Scene from '../Scene.js'
import { zoomingOf } from './cut.js'
import * as Explorer from './explorer.js'
import * as Numbers from './numbers.js'
import { fade } from './paint.js'
import * as Spans from './spans.js'

/** The height of the brush, and the width of a handle. */
const height = 28
const handle = 5

/** The height of the target for a finger. */
const target = 44

export function place(
  scene: Scene.Scene,
  zoomed: Scene.Zoomed,
  handles?: Scene.Pair,
): () => void {
  const axis = Spans.straightOf(zoomed)
  const { bar, space } = scene.theme.sizes ?? {}
  const { label = 8, padding = 20 } = space ?? {}
  scene.below += height + label
  return () => {
    const {
      below,
      foot,
      plot,
      texts,
      theme: { quiet },
    } = scene
    const [x, y, width, down] = plot
    const low =
      foot === undefined
        ? scene.height - padding - below + label
        : y + down + foot + label
    // A fixed margin can be too small for the brush, and the brush then stays
    // on the card.
    const top = Math.max(Math.min(low, scene.height - height), 0)
    const rx = Math.min(bar?.radius ?? 0, height / 4)
    const box = [x, top, width, height] as const
    if (scene.zoom) scene.zoom.brush = box
    const ends = handlesOf(box, axis, handles ?? axis.range)
    const [left, right] = [Math.min(...ends), Math.max(...ends)]
    const draw = (
      x: number,
      width: number,
      rx: number,
      fill = quiet,
    ): Scene.Shape => ['rect', { x, y: top, width, height, rx, fill }]
    texts.push(
      draw(x, width, rx, fade(quiet, 0.08)),
      draw(left, right + handle - left, rx, fade(quiet, 0.16)),
      ...ends.map((end) => draw(end, handle, Math.min(rx, handle / 2))),
    )
  }
}

/** The steps of each key. */
const steps: Readonly<Record<string, number>> = {
  ArrowDown: -1,
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: 1,
  End: 1e9,
  Home: -1e9,
  PageDown: -10,
  PageUp: 10,
}

/** The elements of the two handles. They take the keys. */
type Grips = readonly [HTMLElement, HTMLElement]

/** What a pointer holds: one of the two handles, or both of them. */
type Grab = {
  /** The value below the pointer at the start. */
  readonly at: number
  /** The values of the handles at the start. */
  readonly handles: Scene.Pair
  /** The place of the handle, or 2 for both of them. */
  readonly place: number
}

export const hold: Control.Control = (explorer) => {
  const [track, grips] = build(explorer)
  let grab: Grab | undefined
  const end = () => {
    if (grab) Explorer.release(explorer)
    grab = undefined
  }
  track.onpointerdown = (event) => {
    if (event.button || grab) return
    grab = take(explorer, event)
    if (!grab) return
    grips[grab.place]?.focus({ preventScroll: true })
    track.setPointerCapture(event.pointerId)
  }
  track.onpointermove = (event) => {
    // The button came up in another window, and that window has the event.
    if (!event.buttons) return end()
    const found = grab && read(explorer, event)
    if (!grab || !found) return
    const { handles, place } = grab
    const { at, axis } = found
    const [first, last] = axis.full
    const held = handles.filter((_, side) => side !== 1 - place)
    const shift = Numbers.clamp(
      at - grab.at,
      first - Math.min(...held),
      last - Math.max(...held),
    )
    const next = Spans.both(handles, (end, side) =>
      side === 1 - place ? end : end + shift,
    )
    move(explorer, axis, next)
  }
  track.onpointerup = track.onpointercancel = track.onlostpointercapture = end
  return () => paint(explorer, track, grips)
}

/** Returns the value of the axis below a pointer, and the values of a pixel. */
function read(explorer: Explorer.Explorer, event: PointerEvent) {
  const {
    axes: [axis],
    stage: {
      scene: { zoom },
    },
  } = explorer
  if (!axis || !zoom?.brush) return undefined
  const {
    full: [first, last],
    track: { extra },
  } = axis
  const [left, , width] = zoom.brush
  const [x] = Explorer.pointOf(explorer, event)
  const unit = (last - first) / (width - handle)
  const far = (x - left - handle / 2) * unit
  return { at: extra?.reverse ? last - far : first + far, axis, unit }
}

/**
 * Starts a drag. The window moves below a pointer that pressed the track beside
 * it.
 */
function take(
  explorer: Explorer.Explorer,
  event: PointerEvent,
): Grab | undefined {
  const found = read(explorer, event)
  if (!found) return undefined
  const { at, axis, unit } = found
  const {
    position: [range = axis.full],
  } = explorer
  const { handles = range } = explorer
  const [low, high] = Spans.both(handles, (end) => Math.abs(end - at))
  Explorer.hold(explorer)
  // A mouse needs less space than a finger.
  const reach = (event.pointerType === 'mouse' ? 10 : target / 2) * unit
  if (Math.min(low, high) <= reach) {
    // Two handles in one place share the space around them.
    const isHigh = high < low || (high === low && at > handles[1])
    return { at, handles, place: isHigh ? 1 : 0 }
  }
  if (at >= Math.min(...handles) && at <= Math.max(...handles))
    return { at, handles, place: 2 }

  const [first, last] = axis.full
  const half = Math.abs(handles[1] - handles[0]) / 2
  const middle = Numbers.clamp(at, first + half, last - half)
  const next = [middle - half, middle + half] as const
  move(explorer, axis, next, Explorer.timeOf(explorer))
  return { at, handles: next, place: 2 }
}

/** Returns the left sides of the two handles. */
function handlesOf(
  box: Scene.Rect,
  zoomed: Scene.Zoomed,
  ends: Scene.Pair,
): Scene.Pair {
  const [x, , width] = box
  const {
    full: [first, last],
    track: { extra },
  } = zoomed
  return Spans.both(ends, (end, side) => {
    const share = first < last ? (end - first) / (last - first) : side
    return x + (width - handle) * (extra?.reverse ? 1 - share : share)
  })
}

/**
 * Moves the brush. A range that snaps takes the last name that each handle
 * passed.
 */
function move(
  explorer: Explorer.Explorer,
  axis: Scene.Zoomed,
  handles: Scene.Pair,
  seconds = 0,
): void {
  const { goal, stage } = explorer
  const isStepped =
    zoomingOf(stage.scene)?.options.snap && axis.track.scale.isBand
  const [low, high] = [Math.min(...handles), Math.max(...handles)]
  const ends: Scene.Pair = isStepped
    ? [Math.floor(low + 1e-9), Math.floor(high + 1e-9)]
    : Spans.fit(axis, [low, high])
  // The handles stay below the finger, and the names change one by one.
  Explorer.move(
    explorer,
    [ends, ...goal.slice(1)],
    seconds,
    isStepped ? handles : undefined,
  )
}

/** Moves one handle with a key. The two handles never pass each other. */
function slide(
  explorer: Explorer.Explorer,
  place: number,
  event: KeyboardEvent,
): void {
  const {
    axes: [axis],
    goal: [range],
  } = explorer
  const step = steps[event.key]
  if (!axis || !range || !step) return
  event.preventDefault()
  event.stopPropagation()
  const {
    full: [first, last],
    least,
    track: {
      scale: { isBand },
    },
  } = axis
  const [low, high] = explorer.handles ?? range
  const other = place ? low : high
  // A drag can swap the two handles.
  const isLow = place ? high < low : low <= high
  const size = isBand ? 1 : Math.max(least, (last - first) / 100)
  const [from, to] = isLow
    ? [first, isBand ? Math.ceil(other - 1e-9) - 1 : other - least]
    : [isBand ? Math.floor(other + 1e-9) + 1 : other + least, last]
  if (from > to) return
  const next = Numbers.clamp(range[isLow ? 0 : 1] + step * size, from, to)
  move(explorer, axis, place ? [other, next] : [next, other])
  Explorer.release(explorer)
  Explorer.say(explorer)
}

/** Makes the target for a pointer, and the two handles for the keys. */
function build(
  explorer: Explorer.Explorer,
): readonly [track: HTMLElement, grips: Grips] {
  const track = explorer.layer.appendChild(document.createElement('div'))
  const add = (ariaLabel: string, place: number) => {
    const grip = track.appendChild(document.createElement('div'))
    Object.assign(grip, { ariaLabel, role: 'slider', tabIndex: 0 })
    grip.onkeydown = (event) => slide(explorer, place, event)
    return grip
  }
  return [track, [add('Start', 0), add('End', 1)]]
}

/** Puts the target and the handles over the picture of the brush. */
function paint(
  explorer: Explorer.Explorer,
  track: HTMLElement,
  grips: Grips,
): void {
  const {
    axes: [axis],
    handles,
    position: [range],
    stage: { scene },
  } = explorer
  const box = scene.zoom?.brush
  track.hidden = !box || !axis
  if (!box || !axis) return
  const [left, top, width] = box
  // A finger needs a larger area than a thin brush.
  const above = (target - height) / 2
  track.style.cssText =
    'position:absolute;pointer-events:auto;touch-action:none;cursor:grab;' +
    `left:${left}px;top:${top - above}px;width:${width}px;height:${target}px`
  const {
    full: [first, last],
    track: { scale },
  } = axis
  const ends = handles ?? range ?? axis.range
  const places = handlesOf([0, 0, width, height], axis, ends)
  for (const side of [0, 1] as const) {
    const [x, end, grip] = [places[side], ends[side], grips[side]]
    grip.style.cssText =
      'position:absolute;cursor:ew-resize;border-radius:5px;width:9px;height:32px;' +
      `left:${x + handle / 2 - 4.5}px;top:${target / 2 - 16}px`
    const [now, most] = scale.isBand
      ? [end, last]
      : [((end - first) / (last - first)) * 100, 100]
    Object.assign(grip, {
      ariaValueMax: `${most}`,
      ariaValueMin: '0',
      ariaValueNow: `${Math.round(now)}`,
      ariaValueText: Spans.nameOf(axis, end),
    })
  }
}

/** @module The whole level axis below the plot, with a handle at each end of the range. */
import { type Placer, zoomingOf } from './internal/cut.js'
import * as Explorer from './internal/explorer.js'
import * as Numbers from './internal/numbers.js'
import { fade } from './internal/paint.js'
import * as Spans from './internal/spans.js'
import type { Pair, Rect, Scene, Shape, Zoomed } from './internal/types.js'

/** The height of the brush, and the width of a handle. */
const height = 28
const handle = 5

/** The height of the target for a finger. */
const target = 44

export type Brush = Placer & {
  /** Moves the range with the handles, with the part between them, and with keys. */
  readonly hold: Explorer.Control
}

/** Returns the left sides of the two handles. */
function handlesOf(box: Rect, zoomed: Zoomed, ends: Pair) {
  const [x, , width] = box
  const {
    full: [first, last],
    track,
  } = zoomed
  return ends.map((end, i) => {
    const share = first < last ? (end - first) / (last - first) : i
    return x + (width - handle) * (track.extra?.reverse ? 1 - share : share)
  }) as [number, number]
}

function place(scene: Scene, zoomed: Zoomed, handles?: Pair): () => void {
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
    // A fixed margin can be too small for the brush, and the brush then stays on the card.
    const top = Math.max(Math.min(low, scene.height - height), 0)
    const rx = Math.min(bar?.radius ?? 0, height / 4)
    scene.zoom!.brush = [x, top, width, height]
    const ends = handlesOf(scene.zoom!.brush, axis, handles ?? axis.range)
    const [left, right] = [Math.min(...ends), Math.max(...ends)]
    const box = (x: number, width: number, rx: number, fill = quiet): Shape => [
      'rect',
      { x, y: top, width, height, rx, fill },
    ]
    texts.push(
      box(x, width, rx, fade(quiet, 0.08)),
      box(left, right + handle - left, rx, fade(quiet, 0.16)),
      ...ends.map((end) => box(end, handle, Math.min(rx, handle / 2))),
    )
  }
}

/** Moves the brush. A range that snaps takes the last name that each handle passed. */
function move(explorer: Explorer.Explorer, handles: Pair, seconds = 0): void {
  const {
    axes: [axis],
    goal,
    stage,
  } = explorer
  const isStepped =
    zoomingOf(stage.scene)!.options.snap && axis!.track.scale.isBand
  const [low, high] = [Math.min(...handles), Math.max(...handles)]
  const ends: Pair = isStepped
    ? [Math.floor(low + 1e-9), Math.floor(high + 1e-9)]
    : Spans.fit(axis!, [low, high])
  // The handles stay below the finger, and the names change one by one.
  Explorer.move(
    explorer,
    [ends, ...goal.slice(1)],
    seconds,
    isStepped ? handles : undefined,
  )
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
  const {
    full: [first, last],
    least,
    track: { scale },
  } = axis!
  const step = steps[event.key]
  if (!step) return
  event.preventDefault()
  event.stopPropagation()
  const handles = explorer.handles ?? range!
  const other = handles[1 - place]!
  // A drag can swap the two handles.
  const isLow = place ? handles[1] < handles[0] : handles[0] <= handles[1]
  const { isBand } = scale
  const size = isBand ? 1 : Math.max(least, (last - first) / 100)
  const [from, to] = isLow
    ? [first, isBand ? Math.ceil(other - 1e-9) - 1 : other - least]
    : [isBand ? Math.floor(other + 1e-9) + 1 : other + least, last]
  if (from > to) return
  const next = Numbers.clamp(range![isLow ? 0 : 1] + step * size, from, to)
  move(explorer, place ? [other, next] : [next, other])
  Explorer.release(explorer)
  Explorer.say(explorer)
}

/** Makes the target for a pointer, and the two handles for the keys. */
function build(
  explorer: Explorer.Explorer,
): readonly [track: HTMLElement, HTMLElement[]] {
  const track = explorer.layer.appendChild(document.createElement('div'))
  const grips = ['Start', 'End'].map((label, i) => {
    const grip = track.appendChild(document.createElement('div'))
    Object.assign(grip, { ariaLabel: label, role: 'slider', tabIndex: 0 })
    grip.onkeydown = (event) => slide(explorer, i, event)
    return grip
  })
  return [track, grips]
}

const hold: Explorer.Control = (explorer) => {
  const { stage } = explorer
  const [track, grips] = build(explorer)
  let start:
    | { readonly at: number; readonly handles: Pair; readonly place: number }
    | undefined

  const widthOf = () => stage.scene.zoom!.brush![2] - handle
  /** Returns the value of the axis below a pointer. */
  const valueOf = (event: PointerEvent) => {
    const {
      full: [first, last],
      track: { extra },
    } = explorer.axes[0]!
    const [x] = stage.scene.zoom!.brush!
    const share =
      (Explorer.pointOf(explorer, event)[0] - x - handle / 2) / widthOf()
    return first + (last - first) * (extra?.reverse ? 1 - share : share)
  }
  const end = () => {
    if (start) Explorer.release(explorer)
    start = undefined
  }
  track.onpointerdown = (event) => {
    if (event.button || start) return
    const {
      full: [first, last],
    } = explorer.axes[0]!
    const at = valueOf(event)
    let handles = explorer.handles ?? explorer.position[0]!
    const [low, high] = handles.map((end) => Math.abs(end - at)) as [
      number,
      number,
    ]
    // Two handles in one place share the space around them.
    const near = high < low || (high === low && at > handles[1]) ? 1 : 0
    // A mouse needs less space than a finger.
    const reach =
      ((event.pointerType === 'mouse' ? 10 : target / 2) * (last - first)) /
      widthOf()
    const place = Math.min(low, high) <= reach ? near : 2
    Explorer.hold(explorer)
    if (place > 1 && (at < Math.min(...handles) || at > Math.max(...handles))) {
      // The window moves below a pointer that pressed the track beside it.
      const half = Math.abs(handles[1] - handles[0]) / 2
      const middle = Numbers.clamp(at, first + half, last - half)
      handles = [middle - half, middle + half]
      move(explorer, handles, Explorer.timeOf(explorer))
    }
    start = { at, handles, place }
    grips[place]?.focus({ preventScroll: true })
    track.setPointerCapture(event.pointerId)
  }
  track.onpointermove = (event) => {
    // The button came up in another window, and that window has the event.
    if (!event.buttons) return end()
    if (!start) return
    const { at, handles, place } = start
    const {
      full: [first, last],
    } = explorer.axes[0]!
    const moved = place > 1 ? handles : [handles[place]!]
    const shift = Numbers.clamp(
      valueOf(event) - at,
      first - Math.min(...moved),
      last - Math.max(...moved),
    )
    const next = handles.map((end, i) => (place === 1 - i ? end : end + shift))
    move(explorer, next as [number, number])
  }
  track.onpointerup = track.onpointercancel = track.onlostpointercapture = end
  return () => paint(explorer, track, grips)
}

/** Puts the target and the handles over the picture of the brush. */
function paint(
  explorer: Explorer.Explorer,
  track: HTMLElement,
  grips: readonly HTMLElement[],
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
  const ends = handles ?? range!
  for (const [i, x] of handlesOf([0, 0, width, height], axis, ends).entries()) {
    const grip = grips[i]!
    grip.style.cssText =
      'position:absolute;cursor:ew-resize;border-radius:5px;width:9px;height:32px;' +
      `left:${x + handle / 2 - 4.5}px;top:${target / 2 - 16}px`
    const end = ends[i]!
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

/** Shows the whole axis, as in `zoom({ brush })`. The part `explore` lets a reader move it. */
export const brush: Brush = { hold, place }

/**
 * Shows the controls of zoom: the handles of the brush, the selected area, and the button that
 * shows all the data again.
 * @module
 */
import type { Data } from './data.js'
import * as Dom from './dom.js'
import * as Explorer from './explorer.js'
import type { Axis } from './range.js'
import * as Range from './range.js'

export type Parts = {
  readonly destroy: () => void
  /** The two handles. The first one has the start of the range, until a reader swaps them. */
  readonly grips: readonly [HTMLElement, HTMLElement]
  /** Puts the handles, the button, and the picture of the brush at a range. */
  readonly paint: () => void
  readonly reset: HTMLElement
  /** Tells a screen reader about the range. */
  readonly say: () => void
  /** Shows the area between two places of the drawing, or hides it. */
  readonly select: (area?: readonly [x: number, y: number, right: number, low: number]) => void
  /** The part of the brush between the handles, and the track around it. */
  readonly track: HTMLElement
}

/** The width of a target for a finger in CSS pixels. */
const target = 44

/** Returns the words for a place on an axis. */
export function name(data: Data, axis: Axis, share: number): string {
  const { names, type } = data.axes[axis.at]!
  const value = Number(axis.scale.invert(share))
  if (names) return names[Math.round(value)] ?? ''
  if (type !== 'time') return value.toLocaleString(undefined, { maximumSignificantDigits: 4 })
  const [first, last] = Range.toValues(axis, [0, 1])
  // A short axis needs the time of the day.
  const timeStyle = last - first < 864e5 * 8 ? 'short' : undefined
  const options = { dateStyle: 'medium', timeStyle, timeZone: 'UTC' } as const
  return new Date(value).toLocaleString(undefined, options)
}

/** Returns whether the first position of an axis is on the right. */
export const isTurned = (data: Data, axis: Axis) => {
  const [from, to] = data.axes[axis.at]!.range
  return from > to
}

function place(element: HTMLElement, box: readonly number[], size: Data['size']): void {
  const names = ['left', 'top', 'width', 'height'] as const
  names.forEach((side, i) => {
    // Shares follow a picture that becomes smaller with its container.
    element.style[side] = `${(box[i]! / size[i % 2]!) * 100}%`
  })
}

/** Moves the picture of the brush, and the targets above it. */
function paintBrush(explorer: Explorer.Explorer, parts: Parts): void {
  const data = Explorer.dataOf(explorer)
  const [axis] = explorer.axes
  const { grips, track } = parts
  const box = data.zoom?.brush
  track.hidden = !box || !axis
  if (!box || !axis) return
  const [left, top, width, height, handle, shape] = box
  const svg = explorer.root.children[1]!
  const k = explorer.root.clientWidth / data.size[0]
  const turned = isTurned(data, axis)
  const ends = Explorer.handlesOf(explorer)
  const px = ends.map((end) => (turned ? 1 - end : end) * (width - handle))
  const [low, high] = [Math.min(...px), Math.max(...px)]
  // The core writes two decimals, and the picture then has the same text.
  const round = (value: number) => Math.round(value * 100) / 100
  Dom.set(svg.children[shape + 1]!, { width: round(high - low + handle), x: round(left + low) })
  place(track, [left, top, width, height], data.size)
  // A finger needs a larger area than a thin brush, and the area of a handle has its center there.
  const room = Math.max(target / k, height)
  Object.assign(track.style, { height: `${(room / data.size[1]) * 100}%` })
  track.style.top = `${((top + (height - room) / 2) / data.size[1]) * 100}%`
  const middle = (low + high) / 2
  grips.forEach((grip, i) => {
    const at = px[i]!
    Dom.set(svg.children[shape + 2 + i]!, { x: round(left + at) })
    const half = target / k / 2 - handle / 2
    // Two targets that touch share the space between them.
    const isLow = at < middle || (at === middle && !i)
    const start = isLow ? Math.min(at - half, middle + handle / 2 - target / k) : at - half
    const from = isLow ? start : Math.max(start, middle + handle / 2)
    grip.style.left = `${(from / width) * 100}%`
    grip.style.setProperty('--sg-at', `${(at + handle / 2 - from) * k}px`)
    const share = ends[i]!
    Dom.set(grip, {
      'aria-valuenow': Math.round(share * (axis.rows > 1 ? axis.rows - 1 : 100)),
      'aria-valuemax': axis.rows > 1 ? axis.rows - 1 : 100,
      'aria-valuemin': 0,
      'aria-valuetext': name(data, axis, share),
    })
  })
}

/** Puts the button beside the title, or into the corner of the plot when nothing is above it. */
function placeReset(explorer: Explorer.Explorer, reset: HTMLElement) {
  const { plot, size, zoom } = Explorer.dataOf(explorer)
  reset.hidden = !zoom?.reset || Explorer.isWhole(explorer)
  const [left, top, width] = plot
  const isBeside = top >= 52
  reset.style.top = `${((isBeside ? 17 : top + 8) / size[1]) * 100}%`
  reset.style.right = `${((isBeside ? 20 : size[0] - left - width + 8) / size[0]) * 100}%`
}

/** Adds the controls to a chart. They stay when the chart draws again. */
export function create(explorer: Explorer.Explorer): Parts {
  const { root } = explorer
  const layer = Dom.add(root, 'div')
  layer.className = 'sg-zoom'
  const add = (parent: Element, kind: string, className: string, text?: string) => {
    const element = Dom.add(parent, kind, text)
    element.className = className
    return element
  }
  const area = add(layer, 'div', 'sg-area')
  const track = add(layer, 'div', 'sg-track')
  const grips = ['Start', 'End'].map((label) => {
    const grip = add(track, 'div', 'sg-grip')
    Dom.set(grip, { 'aria-label': label, role: 'slider', tabindex: 0 })
    return grip
  }) as [HTMLElement, HTMLElement]
  const reset = add(layer, 'button', 'sg-reset', String(Explorer.dataOf(explorer).zoom!.reset))
  Dom.set(reset, { type: 'button' })
  const voice = add(layer, 'div', 'sg-voice')
  Dom.set(voice, { 'aria-live': 'polite' })
  area.hidden = true

  const parts: Parts = {
    destroy: () => layer.remove(),
    grips,
    paint() {
      placeReset(explorer, reset)
      paintBrush(explorer, parts)
    },
    reset,
    say() {
      const data = Explorer.dataOf(explorer)
      voice.textContent = explorer.axes
        .map((axis, i) => explorer.motion.goal[i]!.map((end) => name(data, axis, end)).join(' – '))
        .join(', ')
    },
    select(box) {
      area.hidden = !box
      if (!box) return
      const [x, y, right, low] = box
      place(area, [x, y, right - x, low - y], Explorer.dataOf(explorer).size)
    },
    track,
  }
  return parts
}

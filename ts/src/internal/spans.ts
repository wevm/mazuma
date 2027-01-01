/**
 * @module The ranges of the axes that zoom, in the space where each axis is
 * straight.
 */
import type * as Scene from '../Scene.js'
import { straighten } from './cut.js'
import * as Numbers from './numbers.js'

/** A place in pixels of the element. */
export type Point = readonly [x: number, y: number]

/** Changes both ends of a range. `side` is 0 for the first one. */
export function both<end>(
  pair: Scene.Pair,
  change: (end: number, side: 0 | 1) => end,
): readonly [end, end] {
  const [from, to] = pair
  return [change(from, 0), change(to, 1)]
}

/** Returns an axis in the space where it is straight. */
export function straightOf(own: Scene.Zoomed): Scene.Zoomed {
  const { full, least, range, track } = own
  const ends = both(full, track.bend)
  // Two rows can have almost the same position.
  const size = ((ends[1] - ends[0]) * least) / (full[1] - full[0])
  return { ...own, full: ends, least: size, range: both(range, track.bend) }
}

/** A smaller distance than this one is a mistake of rounding. */
export function isNear(a: number, b: number, pair: Scene.Pair): boolean {
  const [first, last] = pair
  return Math.abs(a - b) <= (last - first) * 1e-9
}

/** Keeps a range inside the data, and at least as long as the shortest one. */
export function fit(zoomed: Scene.Zoomed, pair: Scene.Pair): Scene.Pair {
  const {
    full: [first, last],
    least,
  } = zoomed
  const [from, to] = pair
  const span = Numbers.clamp(to - from, least, last - first)
  const start = Numbers.clamp((from + to - span) / 2, first, last - span)
  return [start, start + span]
}

/** Returns the space of a name before its middle. */
export function padOf(zoomed: Scene.Zoomed): number {
  const { full, track } = zoomed
  return track.scale.isBand ? full[0] - (track.whole ?? track).lo : 0
}

/** Returns the value below a point, when the axis shows a range. */
export function valueAt(
  axis: Scene.Zoomed,
  pair: Scene.Pair,
  point: Point,
): number {
  const [from, to] = pair
  const [start, end] = axis.track.range
  const pad = padOf(axis)
  const share = (point[axis.name < 'y' ? 0 : 1] - start) / (end - start)
  return from - pad + (to - from + pad * 2) * share
}

/**
 * Makes ranges `factor` times shorter, and moves the value below `from` to
 * `to`.
 */
export function scale(
  axes: readonly Scene.Zoomed[],
  start: readonly Scene.Pair[],
  factor: number,
  from: Point,
  to = from,
): readonly Scene.Pair[] {
  return axes.map((axis, i) => {
    const { full, least } = axis
    const pair = start[i] ?? full
    const [low, high] = pair
    const room = padOf(axis) * 2
    const span =
      Numbers.clamp(
        (high - low + room) / factor,
        least + room,
        full[1] - full[0] + room,
      ) - room
    // The value has its distance from the start of a range of this length.
    const next = valueAt(axis, pair, from) - valueAt(axis, [0, span], to)
    return fit(axis, [next, next + span])
  })
}

/** Returns the words for a place on an axis. */
export function nameOf(zoomed: Scene.Zoomed, at: number): string {
  const {
    full: [first, last],
    track,
  } = zoomed
  const { format = Numbers.plain, names, scale } = track
  if (scale.isBand) return [...names.keys()][Math.round(at)] ?? ''
  if (!scale.unit) return format(straighten(track, at))
  // A short axis needs the time of the day.
  const unit = last - first > scale.unit * 8 ? scale.unit : 1
  return scale.name(track, Math.floor(at / unit) * unit)
}

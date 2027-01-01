/** @module Labels of an axis at an angle, on new lines, or at other values. */
import type * as Axis from '../Axis.js'
import type * as Scene from '../Scene.js'
import { besideOf, writeLabel } from './frame.js'
import type { sizesOf } from './frame.js'
import * as Numbers from './numbers.js'
import { placesOf } from './places.js'
import * as Text from './text.js'
import * as Track from './track.js'

/** The smallest distance from a turned label to the edge of the card. */
const edge = 6

/** The two ends of a label along its axis. */
type Span = readonly [from: number, to: number]

/**
 * The labels of one axis: their options, their angle, and the sizes of the
 * theme.
 */
export type Job = ReturnType<typeof sizesOf> & {
  readonly cosine: number
  /** The space between two labels. */
  readonly gap: number
  /** Whether turned labels start on the left of their ticks. */
  readonly isLeft: boolean
  readonly options: Axis.labels.Options
  /**
   * Whether the labels lie above their place, on the side away from the bottom.
   */
  readonly rises: boolean
  readonly rotate: number
  readonly scene: Scene.Scene
  readonly seat: Axis.Seat
  readonly sine: number
}

/** One label with its place along the axis. */
type Item = {
  readonly at: number
  /** Whether it lies on the card. A number cannot move, and a name can. */
  readonly hasSpace: boolean
  /** Its size along the axis. */
  readonly long: number
  readonly name: string
  readonly span: Span
}

/** Decides which labels stay, and writes them. */
export function draw(job: Job): void {
  const { axis, gap, options, rotate, scene, seat } = job
  const { isExact, isLevel, track } = seat
  const {
    labels,
    names,
    range: [from, to],
    scale: { isBand },
  } = track
  const [, , across, down] = scene.plot
  const count = labels.length
  const band = isBand
    ? Math.abs(to - from) / (track.hi - track.lo)
    : (isLevel ? across : down) / count
  const items = labels.map(([name, value]) => itemOf(job, name, value, band))
  const needed = Math.max(...items.map(({ long }) => long)) + gap
  const { every, isWhole, limit } = thin(job, band, needed)
  // A name counts its place among all names, so a range does not change the
  // ones with a label.
  const [[, start] = ['', 0]] = labels
  const first = isBand ? start : 0
  const after = isBand ? names.size - first - count : 0
  const keep = isWhole ? 'all' : options.keep
  for (const { at, name } of pick(items, every, keep, first, after)) {
    const isFull = (options.isWrapped || isExact) && !rotate
    const room = roomOf(job, at, limit, isWhole ? band : undefined)
    const text = isFull ? name : Text.fit(name, axis, room)
    if (text) put(job, text, at)
  }
}

/**
 * Returns the space past the left and the right side that turned labels need.
 */
export function reachOf(job: Job): readonly [number, number] {
  const { axis, cosine, isLeft, rotate, scene, seat } = job
  const { isLevel, track } = seat
  if (!isLevel || !rotate || track.hidden) return [0, 0]
  let far = 0
  for (const [text, value] of track.labels) {
    const at = Track.px(track, value)
    const long = Text.width(text, axis) * cosine
    far = Math.max(
      far,
      isLeft ? long + edge - at : at + long + edge - scene.width,
    )
  }
  // The plot keeps most of the card, and longer names become shorter.
  far = Math.min(far, scene.width / 4)
  return isLeft ? [far, 0] : [0, far]
}

/** Returns the space beside the plot. `width` is the one of the plot. */
export function spaceOf(job: Job, width: number): number {
  const {
    axis,
    label,
    options: { isInside },
    row,
    seat,
  } = job
  const { isLevel, track } = seat
  const {
    hidden,
    labels: all,
    scale: { isBand },
  } = track
  const kept = Track.keptOf(track)
  if (hidden || isInside || !kept[0]) return 0
  if (!isLevel) {
    const most = Math.max(...kept.map(([text]) => Text.width(text, axis)))
    return (isBand ? Math.min(most, row * 7) : most) + label
  }
  const room = Math.max(width - padsOf(seat), 1)
  const band = isBand
    ? room / (track.hi - track.lo)
    : room / Math.max(all.length, 1)
  return (
    Math.max(axis[1], ...kept.map(([text]) => boxOf(job, text, band)[1])) +
    label
  )
}

/** Replaces the values with a label. */
export function setLabels(
  track: Axis.Track,
  options: Axis.labels.Options,
): void {
  const { at, step } = options
  const { hi, lo, scale } = track
  let values = at?.filter((value) => value >= lo && value <= hi)
  if (!values && step) {
    const first = Math.ceil(lo / step - 1e-9)
    const count = Math.min(Math.floor(hi / step + 1e-9) - first + 1, 1001)
    values = Array.from(
      { length: Math.max(count, 0) },
      (_, i) => (first + i) * step,
    )
  }
  if (!values) return
  const write = (value: number) =>
    (track.format ?? Numbers.plain)(value, placesOf(value), true)
  track.labels =
    scale.label?.(track, values) ?? values.map((value) => [write(value), value])
}

/** Measures a label. `band` is the space of one position. */
function itemOf(job: Job, name: string, value: number, band: number): Item {
  const { gap, rotate, scene, seat } = job
  const { isExact, isLevel, track } = seat
  const [wide, high] = boxOf(job, name, band)
  const at = Track.px(track, value)
  const long = isLevel ? wide : high
  const middle = inside(job, at, wide / 2)
  // A wide number near the side of a small card has no space.
  const isFixed = isLevel && isExact && !rotate
  return {
    at,
    hasSpace: !isFixed || (at >= wide / 2 && at + wide / 2 <= scene.width),
    long,
    name,
    span: [middle - long / 2, middle + long / 2 + gap],
  }
}

/**
 * Decides which count of labels has space, and the largest width of each one.
 * With `isWhole`, every name stays in the space of its own position.
 */
function thin(job: Job, band: number, needed: number) {
  const { options, rotate, row, scene, seat } = job
  const { isLevel, track } = seat
  const { isBand } = track.scale
  const count = track.labels.length
  const isAuto = options.keep === undefined && !options.isWrapped
  // A short list names things, and each name matters. A long list is usually a
  // sequence.
  const isShort = isAuto && !rotate && isLevel && !!isBand && count <= 12
  let limit = isLevel ? scene.plot[2] : row * 7
  let every = options.every ?? 1
  if (isAuto && options.every === undefined && isBand && needed > band) {
    if (isShort && band >= 36) limit = band - 4
    else
      every = Math.max(
        Math.ceil(needed / band),
        isLevel ? Math.ceil(count / 7) : 1,
      )
    if (track.cut) every = Track.doubled(every)
  }
  return { every, isWhole: every === 1 && isShort, limit }
}

/**
 * Returns the largest width of a label at a place. `band` is the space of a
 * position that holds its own name.
 */
function roomOf(job: Job, at: number, limit: number, band?: number): number {
  const { cosine, isLeft, padding, rotate, scene, seat } = job
  const { width } = scene
  if (seat.isLevel && rotate)
    return ((isLeft ? at : width - at) - edge + 1) / Math.max(cosine, 0.01)
  if (band === undefined) return limit
  const right = Math.min(at + band / 2, width - padding)
  return Math.min(limit, right - Math.max(at - band / 2, padding) - 4)
}

function touches(one: Span, other: Span): boolean {
  const [from, to] = one
  const [low, high] = other
  return low < to && from < high
}

/**
 * Returns the lines of a label. Only a level axis has space for more than one.
 */
function linesOf(job: Job, text: string, limit: number): readonly string[] {
  const { axis, options, seat } = job
  return options.isWrapped && seat.isLevel
    ? Text.wrap(text, axis, Math.max(limit - 4, 8))
    : [text]
}

/** Returns the width and the height of a label, after its rotation. */
function boxOf(
  job: Job,
  text: string,
  limit: number,
): readonly [width: number, height: number] {
  const { axis, cosine, rotate, sine } = job
  const [size, line] = axis
  const lines = linesOf(job, text, limit)
  const width = Math.max(...lines.map((own) => Text.width(own, axis)))
  if (!rotate) return [width, line * lines.length]
  // Labels at an angle lie beside each other, so only their height counts along
  // the axis.
  const along = Math.min(width, line / Math.max(sine, 0.05))
  return [along, width * sine + size * Math.abs(cosine)]
}

/**
 * Moves the middle of a name so that its ends stay on the card. A number stays
 * at its place.
 */
function inside(job: Job, at: number, half: number): number {
  const { options, padding, scene, seat } = job
  if (options.isInside || !seat.isLevel || seat.isExact) return at
  const least = padding + half
  return Numbers.clamp(at, least, Math.max(scene.width - padding - half, least))
}

/** Writes a label with each of its lines. */
function put(job: Job, text: string, at: number): void {
  const {
    axis,
    isLeft,
    label,
    options: { isInside },
    rises,
    rotate,
    scene,
    seat,
  } = job
  const {
    plot: [x, y, across, down],
  } = scene
  const { isLevel, side, track } = seat
  const [size, line] = axis
  if (!isLevel) {
    const isStart = (side === 'right') !== !!isInside
    const away = (seat.offset + label) * (isInside ? -1 : 1)
    const left = side === 'left' ? x - away : x + across + away
    const low = isInside ? at - 4 : at + size * 0.35
    return writeLabel(scene, text, left, low, {
      'text-anchor': isStart ? undefined : 'end',
      transform: rotate ? Text.turn(rotate, left, low) : undefined,
    })
  }
  let low = besideOf(scene, seat)
  if (isInside)
    low = side === 'bottom' ? y + down - label : y + label + size * 0.7
  if (rotate) {
    // The end of the text that lies next to the axis touches its tick.
    if (!rises) low -= size * 0.35
    return writeLabel(scene, text, at, low, {
      'text-anchor': isLeft ? 'end' : undefined,
      transform: Text.turn(rotate, at, low),
    })
  }
  const lines = linesOf(
    job,
    text,
    track.scale.isBand ? Track.bandOf(track) : across,
  )
  if (rises) low -= line * (lines.length - 1)
  for (const [i, own] of lines.entries()) {
    const middle = inside(job, at, Text.width(own, axis) / 2)
    writeLabel(scene, own, middle, low + line * i, { 'text-anchor': 'middle' })
  }
}

/** Returns the space at the two ends of an axis. */
function padsOf(seat: Axis.Seat): number {
  const {
    extra: { padding },
    track: { pad = 0 },
  } = seat
  const [first, last = first] = [padding ?? pad].flat() as [number, number?]
  return first + last
}

/**
 * Returns the labels that stay. `first` is the place of the first one among
 * all names, and `after` counts the names past the last one.
 */
function pick(
  items: readonly Item[],
  every: number,
  keep: Axis.labels.Options['keep'] = 'start',
  first: number,
  after: number,
): readonly Item[] {
  const nowhere: Span = [Infinity, -Infinity]
  /** The last label that stays. */
  let last = nowhere
  /** Keeps a label that does not touch the last one. */
  const claim = ({ span }: Item) => {
    if (touches(last, span)) return false
    last = span
    return true
  }
  const isNext = (i: number) => (first + i) % every === 0
  if (keep === 'end')
    return [...items]
      .reverse()
      .filter(
        (own, i) => (after + i) % every === 0 && own.hasSpace && claim(own),
      )
      .reverse()
  if (keep === 'both') {
    const end = items.at(-1)
    return items.filter((own, i) => {
      const isKept =
        own === end ||
        (isNext(i) && !(end && touches(end.span, own.span)) && claim(own))
      return isKept && own.hasSpace
    })
  }
  if (keep === 'even') {
    let step = every
    for (; step < items.length; step++) {
      last = nowhere
      if (items.every((own, i) => (first + i) % step || claim(own))) break
    }
    return items.filter((own, i) => (first + i) % step === 0 && own.hasSpace)
  }
  return items.filter(
    (own, i) => isNext(i) && own.hasSpace && (keep === 'all' || claim(own)),
  )
}

/** @module Other ways to place the labels of an axis. */
import { besideOf, sizesOf, writeLabel } from './internal/frame.js'
import * as Numbers from './internal/numbers.js'
import { placesOf } from './internal/places.js'
import * as Text from './internal/text.js'
import * as Track from './internal/track.js'
import type { Labels, Scene, Seat } from './internal/types.js'
/** The smallest distance from a turned label to the edge of the card. */
const edge = 6

/** The two ends of a label along its axis. */
type Span = readonly [from: number, to: number]

function touches(one: Span, other: Span) {
  const [from, to] = one
  const [low, high] = other
  return low < to && from < high
}

/** The labels of one axis: their options, their angle, and the sizes of the theme. */
type Job = ReturnType<typeof sizesOf> & {
  readonly cosine: number
  /** The space between two labels. */
  readonly gap: number
  /** Whether turned labels start on the left of their ticks. */
  readonly isLeft: boolean
  readonly options: labels.Options
  /** Whether the labels lie above their place, on the side away from the bottom. */
  readonly rises: boolean
  readonly rotate: number
  readonly scene: Scene
  readonly seat: Seat
  readonly sine: number
}

/** Changes the labels of an axis, such as `labels({ rotate: -45 })`. */
export function labels(options: labels.Options): Labels {
  const { isInside, minGap, rotate = 0 } = options
  const angle = (rotate * Math.PI) / 180
  return (scene, seat) => {
    const { isLevel, side, track } = seat
    setLabels(track, options)
    if (track.whole) setLabels(track.whole, options)
    const rises = (side === 'top') !== !!isInside
    const job: Job = {
      ...sizesOf(scene),
      cosine: Math.cos(angle),
      gap: minGap ?? (isLevel ? 4 : 0),
      isLeft: rotate < 0 !== rises,
      options,
      rises,
      rotate,
      scene,
      seat,
      sine: Math.abs(Math.sin(angle)),
    }
    return {
      draw: () => {
        if (track.labels.length) draw(job)
      },
      reach: () => reachOf(job),
      space: (width) => spaceOf(job, width),
    }
  }
}

export declare namespace labels {
  type Options = {
    /** The exact values with a label. */
    readonly at?: readonly number[] | undefined
    /** Shows one label of this many. */
    readonly every?: number | undefined
    /** Whether the labels lie inside the plot. */
    readonly isInside?: boolean | undefined
    /** Whether a long name continues on a new line. */
    readonly isWrapped?: boolean | undefined
    /**
     * The labels that stay when they do not fit beside each other. `all` keeps each one, and
     * `start` and `end` count from an end. `both` keeps the two ends, and `even` keeps equal
     * distances. Without it, a short list of names shortens them.
     */
    readonly keep?: 'all' | 'both' | 'end' | 'even' | 'start' | undefined
    /** The space between two labels in pixels. */
    readonly minGap?: number | undefined
    /** Degrees, clockwise, from -90 to 90. */
    readonly rotate?: number | undefined
    /** The distance between two values with a label. */
    readonly step?: number | undefined
  }
}

/** Returns the lines of a label. Only a level axis has space for more than one. */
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
  // Labels at an angle lie beside each other, so only their height counts along the axis.
  const along = Math.min(width, line / Math.max(sine, 0.05))
  return [along, width * sine + size * Math.abs(cosine)]
}

/** Moves the middle of a name so that its ends stay on the card. A number stays at its place. */
function inside(job: Job, at: number, half: number): number {
  const { options, padding, scene, seat } = job
  if (options.isInside || !seat.isLevel || seat.isExact) return at
  const least = padding + half
  return Numbers.clamp(at, least, Math.max(scene.width - padding - half, least))
}

/** Decides which labels stay, and writes them. */
function draw(job: Job): void {
  const {
    axis,
    cosine,
    gap,
    isLeft,
    options,
    padding,
    rotate,
    row,
    scene,
    seat,
  } = job
  const { isWrapped, keep } = options
  const { isExact, isLevel, track } = seat
  const {
    labels: all,
    range: [from, to],
    scale: { isBand },
  } = track
  const {
    plot: [, , across, down],
    width,
  } = scene
  const count = all.length
  const unit = Math.abs(to - from) / (track.hi - track.lo)
  const band = isBand ? unit : (isLevel ? across : down) / count
  const boxes = all.map(([text]) => boxOf(job, text, band))
  const way = isLevel ? 0 : 1
  const needed = Math.max(...boxes.map((box) => box[way])) + gap
  const isAuto = keep === undefined && !isWrapped
  // A short list names things, and each name matters. A long list is usually a sequence.
  const isShort = isAuto && !rotate && isLevel && !!isBand && count <= 12
  let limit = isLevel ? across : row * 7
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
  const isWhole = every === 1 && isShort
  const places = all.map(([, value]) => Track.px(track, value))
  const spans = boxes.map((box, i): Span => {
    const half = box[way] / 2
    const middle = inside(job, places[i]!, box[0] / 2)
    return [middle - half, middle + half + gap]
  })
  // A wide number near the side of a small card has no space, and it cannot move.
  const isFixed = isLevel && isExact && !rotate
  const hasSpace = boxes.map(
    ([wide], i) =>
      !isFixed || (places[i]! >= wide / 2 && places[i]! + wide / 2 <= width),
  )
  // A name counts its place among all names, so a range does not change the ones with a label.
  const first = isBand ? all[0]![1] : 0
  const after = isBand ? track.names.size - first - count : 0
  const kept = pick(
    spans,
    hasSpace,
    every,
    isWhole ? 'all' : (keep ?? 'start'),
    first,
    after,
  )
  const right = width - padding
  const roomOf = (at: number) => {
    if (isLevel && rotate)
      return ((isLeft ? at : width - at) - edge + 1) / Math.max(cosine, 0.01)
    if (!isWhole) return limit
    const own =
      Math.min(at + band / 2, right) - Math.max(at - band / 2, padding) - 4
    return Math.min(limit, own)
  }
  for (const [i, [name]] of all.entries()) {
    if (!kept[i]) continue
    const at = places[i]!
    const text =
      (isWrapped || isExact) && !rotate
        ? name
        : Text.fit(name, axis, roomOf(at))
    if (text) put(job, text, at)
  }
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

/** Returns the space past the left and the right side that turned labels need. */
function reachOf(job: Job): readonly [number, number] {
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
function spaceOf(job: Job, width: number): number {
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

/** Returns the space at the two ends of an axis. */
function padsOf(seat: Seat): number {
  const {
    extra: { padding },
    track: { pad = 0 },
  } = seat
  const [first, last = first] = [padding ?? pad].flat() as [number, number?]
  return first + last
}

/** Replaces the values with a label. */
function setLabels(track: Track.Track, options: labels.Options): void {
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

/** Decides which labels stay. */
function pick(
  spans: readonly Span[],
  hasSpace: readonly boolean[],
  every: number,
  keep: NonNullable<labels.Options['keep']>,
  first: number,
  after: number,
): readonly boolean[] {
  const count = spans.length
  const kept = spans.map(() => false)
  /** Keeps a label that does not touch the last one. */
  let last: Span = [Infinity, -Infinity]
  const claim = (i: number) => {
    if (touches(last, spans[i]!)) return false
    last = spans[i]!
    return true
  }
  const isNext = (i: number) => (first + i) % every === 0
  if (keep === 'all') return spans.map((_, i) => isNext(i) && hasSpace[i]!)
  if (keep === 'end')
    for (let i = count - 1; i >= 0; i--)
      kept[i] =
        (after + count - 1 - i) % every === 0 && hasSpace[i]! && claim(i)
  if (keep === 'start')
    for (let i = 0; i < count; i++)
      kept[i] = isNext(i) && hasSpace[i]! && claim(i)
  if (keep === 'both') {
    const end = spans[count - 1]!
    for (let i = 0; i < count - 1; i++)
      kept[i] = isNext(i) && !touches(end, spans[i]!) && claim(i)
    kept[count - 1] = true
  }
  if (keep === 'even') {
    let step = every
    for (; step < count; step++) {
      last = [Infinity, -Infinity]
      if (spans.every((_, i) => (first + i) % step || claim(i))) break
    }
    return spans.map((_, i) => (first + i) % step === 0 && hasSpace[i]!)
  }
  return kept.map((isKept, i) => isKept && hasSpace[i]!)
}

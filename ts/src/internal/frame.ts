/**
 * @module The frame with every option: any side, several axes, titles, and an
 * own theme.
 */
import type * as Axis from '../Axis.js'
import type * as Chart from '../Chart.js'
import type * as Scene from '../Scene.js'
import type * as Theme from '../Theme.js'
import { describe } from './describe.js'
import { placeHeader } from './header.js'
import * as Numbers from './numbers.js'
import { inset } from './paint.js'
import { entriesOf, isMeasure } from './scene.js'
import * as Text from './text.js'
import * as Track from './track.js'

/** The largest width of a name beside the plot, in rows. */
const rowsMax = 7

/** Returns the sizes that an own theme can change. */
export function sizesOf(scene: Scene.Scene) {
  const {
    theme: { sizes },
  } = scene
  const {
    axis = [11, 13],
    caption = [13, 18],
    space,
    title = [17, 22],
  } = sizes ?? {}
  const { header = 22, label = 8, padding = 20, row = 28 } = space ?? {}
  return { axis, caption, header, label, padding, row, title } as const
}

const opposite = {
  bottom: 'top',
  left: 'right',
  right: 'left',
  top: 'bottom',
} as const

/** An axis with what draws its labels and its title. */
type Part = {
  readonly labels: ReturnType<Axis.Labels>
  readonly seat: Axis.Seat
  readonly title: ReturnType<Axis.Title> | undefined
}

/**
 * Places the header, the legend, and the axes. It returns the function that
 * draws the axes.
 */
export function frame(scene: Scene.Scene, heading: Chart.Heading): () => void {
  nameFirst(scene, heading)
  if (scene.measures) {
    scene.hang = 0
    delete scene.room
    for (const measure of scene.measures) measure()
  }
  const sizes = sizesOf(scene)
  const { caption, header, padding, title } = sizes
  const top = placeHeader(
    scene,
    inCase(heading, sizes),
    padding,
    header,
    title,
    caption,
  )
  const legend = heading.legend?.(scene)
  const parts = seatsOf(scene).map((seat): Part => {
    const { labels = plainLabels, title } = seat.extra
    return {
      labels: labels(scene, seat),
      seat,
      title: title?.(scene, seat),
    }
  })

  // The upright axes come first, because the width of the plot decides the
  // space of the level ones.
  const edges = { bottom: 0, left: 0, right: 0, top: 0 }
  reserve(parts, edges, false, 0)
  const [x, across] = placeAcross(scene, parts, edges)
  edges.bottom += scene.hang
  reserve(parts, edges, true, across)
  scene.foot = edges.bottom
  const [y, down] = placeDown(scene, parts, edges, top)
  scene.plot = [x, y, across, down]
  for (const { seat } of parts) setRange(scene, seat)
  legend?.(top)
  if (scene.isLevel) scene.press = press
  return () => {
    drawCard(scene)
    for (const { labels, seat, title } of parts) {
      drawLines(scene, seat)
      if (!seat.track.hidden) labels.draw()
      title?.draw()
    }
  }
}

/**
 * Names the positions of the first base axis alone in the description. A second
 * one has other positions.
 */
function nameFirst(scene: Scene.Scene, heading: Chart.Heading): void {
  const { sources } = scene
  const [main] = sources.find(([, , entries]) => entries[0]) ?? []
  const own = sources.filter(([base]) => base === main)
  if (!main || !sources[own.length]) return
  const { title = '' } = heading
  scene.title = describe(
    { ...scene, title },
    entriesOf({ ...scene, sources: own }),
  )
}

/** Changes the letters of the header, when the theme asks for it. */
export function inCase(
  heading: Chart.Heading,
  types: Pick<Theme.Sizes, 'caption' | 'title'>,
): Chart.Heading {
  const { caption, title } = types
  const change = (type: Theme.Type | undefined, text: string) =>
    type?.[4]?.(text) ?? text
  const { subtitle, title: own } = heading
  return {
    ...heading,
    subtitle: subtitle && change(caption, subtitle),
    summary(scene) {
      const show = heading.summary?.(scene)
      return show && ((push) => change(caption, show(push)))
    },
    title: own && change(title, own),
  }
}

const none: Axis.Sides & { readonly least?: number | undefined } = {
  bottom: 0,
  left: 0,
  right: 0,
  top: 0,
}

export function drawCard(scene: Scene.Scene): void {
  const { height, shapes, theme, width } = scene
  const { edge = 0, radius = 0 } = theme.sizes?.card ?? {}
  const [x, y, wide, high] = inset([0, 0, width, height], edge)
  const pen = edge > 0 && { 'stroke-width': edge, stroke: theme.baseline }
  const box = { x, y, width: wide, height: high, rx: radius }
  shapes.push(['rect', { ...box, ...pen, fill: theme.background }])
}

/** Adds a label. `style` turns it, or moves its anchor. */
export function writeLabel(
  scene: Scene.Scene,
  text: string,
  x: number,
  y: number,
  style: Scene.Shape[1],
): void {
  const more = {
    ...style,
    style: 'font-variant-numeric: tabular-nums',
    fill: scene.theme.quiet,
  }
  Text.write(scene, text, x, y, sizesOf(scene).axis, more)
}

/**
 * Returns the place of a label beside its axis. For a level axis, it is the
 * height of the letters. For another one, it is the left or the right end of
 * the text.
 */
export function besideOf(scene: Scene.Scene, seat: Axis.Seat): number {
  const { offset, side } = seat
  const {
    plot: [x, y, across, down],
  } = scene
  const {
    axis: [size],
    label,
  } = sizesOf(scene)
  const away = offset + label
  if (side === 'bottom') return y + down + away + size * 0.85
  if (side === 'top') return y - away - size * 0.15
  return side === 'left' ? x - away : x + across + away
}

/**
 * Adds the space of the level axes, or of the upright ones, to their sides.
 * `width` is the one of the plot.
 */
function reserve(
  parts: readonly Part[],
  edges: Axis.Sides,
  isLevel: boolean,
  width: number,
): void {
  for (const { labels, seat, title } of parts) {
    if (seat.isLevel !== isLevel) continue
    const { extra, side } = seat
    seat.space = extra.size ?? (title?.space ?? 0) + labels.space(width)
    seat.offset = edges[side]
    edges[side] += seat.space
  }
}

/** Returns the left end of the plot, and its width. */
function placeAcross(
  scene: Scene.Scene,
  parts: readonly Part[],
  edges: Axis.Sides,
): readonly [x: number, across: number] {
  const { margin, outside = none, room, width } = scene
  const { axis, padding: pad } = sizesOf(scene)
  const [left, right] = overhang(parts, axis, !!scene.zoom)
  // The first label may use the padding of the card, because the labels of the
  // names end there.
  edges.left = Math.max(edges.left + (room?.left ?? 0), left - pad)
  edges.right = Math.max(edges.right, right, room?.right ?? 0)
  let x = pad + outside.left + edges.left
  let across =
    width -
    (pad + outside.left) -
    edges.left -
    (pad + outside.right) -
    edges.right
  if (margin) [x, across] = [margin.left, width - margin.left - margin.right]
  // Turned labels can need space past the plot, and their reach depends on its
  // place.
  scene.plot = [x, 0, across, 0]
  for (const { seat } of parts) if (seat.isLevel) setRange(scene, seat)
  const turned = margin
    ? []
    : parts.map(({ labels }) => labels.reach?.() ?? [0, 0])
  const before = Math.max(0, ...turned.map(([left]) => left))
  const after = Math.max(0, ...turned.map(([, right]) => right))
  return [x + before, Math.max(across - (before + after), 0)]
}

/**
 * Returns the top of the plot, and its height. `top` is the space of the
 * header.
 */
function placeDown(
  scene: Scene.Scene,
  parts: readonly Part[],
  edges: Axis.Sides,
  top: number,
): readonly [y: number, down: number] {
  const { below, margin, outside = none, width } = scene
  const { axis, padding, row } = sizesOf(scene)
  const above = Math.max(top, axis[0] / 2) + outside.top
  const y =
    above +
    Math.max(0, ...parts.map(({ title }) => title?.top ?? 0)) +
    edges.top
  const rest = y + (padding + below) + edges.bottom
  scene.height ??= Math.max(
    natural(parts, row, width, rest),
    outside.least ? top + outside.least : 0,
  )
  return margin
    ? [margin.top, scene.height - margin.top - margin.bottom]
    : [y, Math.max(scene.height - rest, 0)]
}

/**
 * The labels without options. A short list of names shortens each of them, and
 * a long one leaves some out.
 */
function plainLabels(
  scene: Scene.Scene,
  seat: Axis.Seat,
): ReturnType<Axis.Labels> {
  const { isLevel, track } = seat
  const { axis, label, row } = sizesOf(scene)
  return {
    draw: () => drawPlain(scene, seat),
    space() {
      const kept = Track.keptOf(track)
      if (track.hidden || !kept[0]) return 0
      if (isLevel) return axis[1] + label
      const most = widest(kept, axis)
      return (track.scale.isBand ? Math.min(most, row * rowsMax) : most) + label
    },
  }
}

/** Writes the labels that have space beside each other. */
function drawPlain(scene: Scene.Scene, seat: Axis.Seat): void {
  const { isExact, isLevel, side, track } = seat
  const { axis, padding: pad, row } = sizesOf(scene)
  const {
    labels,
    scale: { isBand },
  } = track
  const {
    plot: [, , across],
    width,
  } = scene
  const [size, line] = axis
  const band = Track.bandOf(track)
  const needed = isLevel ? widest(labels, axis) + 4 : line
  const isShort = isLevel && isBand && !labels[12]
  let every = 1
  if (isBand && needed > band && !(isShort && band >= 36))
    every = Math.ceil(Math.max(needed / band, isLevel ? labels.length / 7 : 1))
  const right = width - pad
  const beside = besideOf(scene, seat)
  /** The two ends of the last label. */
  let [from, to] = [Infinity, -Infinity]
  for (const [name, value] of labels) {
    const at = Track.px(track, value)
    const half = (isLevel ? Text.width(name, axis) : line) / 2
    // A wide number near the side of a small card has no space, and it cannot
    // move.
    const isLost = isLevel && isExact && (at < half || at + half > width)
    if ((isBand && value % every) || isLost) continue
    const inside = (half: number) => {
      const least = pad + half
      return isLevel && !isExact
        ? Numbers.clamp(at, least, Math.max(right - half, least))
        : at
    }
    let room = isLevel ? across : row * rowsMax
    if (every < 2 && isShort)
      room = Math.min(at + band / 2, right) - Math.max(at - band / 2, pad) - 4
    else {
      const low = inside(half) - half
      const high = low + half * 2 + (isLevel ? 4 : 0)
      if (low < to && from < high) continue
      ;[from, to] = [low, high]
    }
    // A number without its last digits would be another number.
    const text = isExact ? name : Text.fit(name, axis, room)
    if (!text) continue
    if (isLevel)
      writeLabel(scene, text, inside(Text.width(text, axis) / 2), beside, {
        'text-anchor': 'middle',
      })
    else
      writeLabel(scene, text, beside, at + size * 0.35, {
        'text-anchor': side === 'left' ? 'end' : undefined,
      })
  }
}

/** Finds the side of each axis, in the order of their first use. */
function seatsOf(scene: Scene.Scene): readonly Axis.Seat[] {
  const seats: Axis.Seat[] = []
  for (const [name, track] of scene.order?.(scene) ??
    Object.entries(scene.tracks)) {
    const isLevel = name < 'y'
    const { extra = {}, scale } = track
    const isExact = !scale.isBand && isMeasure(scene, track)
    seats.push({
      extra,
      isExact,
      // One grid is enough for marks that grow in both directions.
      isFirst: isExact && !(isLevel && seats.some((seat) => seat.isExact)),
      isLevel,
      name,
      offset: 0,
      side: extra.side ?? sideOf(seats, isLevel, scale.isBand),
      space: 0,
      track,
    })
  }
  return seats
}

/** Returns the side of an axis without an own one. */
function sideOf(
  seats: readonly Axis.Seat[],
  isLevel: boolean,
  isBand?: boolean,
): Axis.Side {
  const first = seats.find((seat) => seat.isLevel === isLevel)
  if (first) return opposite[first.side]
  if (isLevel) return 'bottom'
  // Value labels at the end of the plot lie next to the most recent values.
  return isBand ? 'left' : 'right'
}

/** Returns the width of the longest label. */
function widest(labels: Axis.Track['labels'], type: Theme.Type) {
  return labels.reduce(
    (most, [text]) => Math.max(most, Text.width(text, type)),
    0,
  )
}

/**
 * Returns half of each outer label of a level axis with values. They lie past
 * its ends.
 */
function overhang(
  parts: readonly Part[],
  type: Theme.Type,
  hasRange: boolean,
): readonly [left: number, right: number] {
  let [left, right] = [0, 0]
  for (const { seat } of parts) {
    const { extra, isExact, isLevel, track } = seat
    const { hidden, labels } = track
    if (!isLevel || !isExact || hidden || !labels[0]) continue
    // Any label of a range can reach an end, and the plot must not move when it
    // does.
    const kept = hasRange ? Track.keptOf(track) : undefined
    const first = widest(kept ?? labels.slice(0, 1), type) / 2
    const last = widest(kept ?? labels.slice(-1), type) / 2
    left = Math.max(left, extra.reverse ? last : first)
    right = Math.max(right, extra.reverse ? first : last)
  }
  return [left, right]
}

/**
 * Returns a height for a chart without one. Names beside the plot need one row
 * each.
 */
function natural(
  parts: readonly Part[],
  row: number,
  width: number,
  rest: number,
): number {
  const rows = parts.map(({ seat }) => {
    const { names, scale, slots } = seat.track
    if (seat.isLevel || !scale.isBand) return 0
    return names.size * Math.sqrt(slots.size || 1) * row
  })
  const most = Math.max(...rows)
  return Math.min(
    most ? Math.max(most, 80) + rest : Math.max(width * 0.6, rest + 160),
    4096,
  )
}

/** Decides the pixels of the two ends of an axis. */
function setRange(scene: Scene.Scene, seat: Axis.Seat): void {
  const {
    plot: [x, y, across, down],
  } = scene
  const { extra, isLevel, track } = seat
  const {
    pad = 0,
    scale: { isBand },
  } = track
  const { padding = pad, reverse } = extra
  let [first, last] = [padding].flat() as [number, number?]
  last ??= first
  const [start, length] = isLevel ? [x, across] : [y, down]
  if (first + last > length - 1) first = last = 0
  // Values grow up, and names read down.
  const ends: [number, number] =
    isLevel || isBand
      ? [start + first, start + length - last]
      : [start + length - first, start + last]
  track.range = reverse ? [ends[1], ends[0]] : ends
}

/** Draws the gridlines of an axis, and its line at zero. */
function drawLines(scene: Scene.Scene, seat: Axis.Seat): void {
  const { isExact, isFirst, isLevel, name, track } = seat
  const {
    plot: [x, y, across, down],
    shapes,
    theme,
  } = scene
  const { dash, width = 1 } = theme.sizes?.grid ?? {}
  // A second axis has other values, and its lines would mix with those of the
  // first.
  const { grid = isFirst && !name[1], hidden, labels } = track
  for (const [, value] of labels) {
    const at = Track.px(track, value)
    // The zero of a time is a day in 1970.
    const isZero = !value && isExact && !track.scale.unit
    if (!grid && !(isZero && !name[1] && !hidden)) continue
    const line = isLevel
      ? { x1: at, y1: y, x2: at, y2: y + down }
      : { x1: x, y1: at, x2: x + across, y2: at }
    const dashes = dash && !isZero ? dash.map(Numbers.px).join(' ') : undefined
    const pen = { 'stroke-width': width, 'stroke-dasharray': dashes }
    shapes.push([
      'line',
      { ...line, ...pen, stroke: isZero ? theme.baseline : theme.grid },
    ])
  }
}

/**
 * Moves down the names with the arrow keys. The arrows of a slider count up,
 * and browsers disagree about a slider that stands upright.
 */
function press(event: KeyboardEvent): void {
  const { key } = event
  const step = Number(key === 'ArrowDown') - Number(key === 'ArrowUp')
  if (!step) return
  const input = event.target as HTMLInputElement
  event.preventDefault()
  input.valueAsNumber += step
  input.dispatchEvent(new Event('input'))
}

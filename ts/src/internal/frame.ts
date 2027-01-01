/**
 * @module The frame with every option: any side, several axes, titles, and an
 * own theme.
 */
import type * as Axis from '../Axis.js'
import type * as Chart from '../Chart.js'
import type * as Scene from '../Scene.js'
import type * as Theme from '../Theme.js'
import { placeHeader } from './header.js'
import * as Numbers from './numbers.js'
import { inset } from './paint.js'
import { isMeasure } from './scene.js'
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

/**
 * Places the header, the legend, and the axes. It returns the function that
 * draws the axes.
 */
export function frame(scene: Scene.Scene, heading: Chart.Heading): () => void {
  const { margin, width } = scene
  if (scene.measures) {
    scene.hang = 0
    delete scene.room
    for (const measure of scene.measures) measure()
  }
  const sizes = sizesOf(scene)
  const { axis, caption, header, padding: pad, title } = sizes
  const top = placeHeader(
    scene,
    inCase(heading, sizes),
    pad,
    header,
    title,
    caption,
  )
  const legend = heading.legend?.(scene)
  const { outside = none } = scene
  const seats = seatsOf(scene)
  const titles = seats.map((seat) => seat.extra.title?.(scene, seat))
  const labels = seats.map((seat) =>
    (seat.extra.labels ?? plainLabels)(scene, seat),
  )
  const above = Math.max(top, axis[0] / 2) + outside.top
  const sides = {
    ...outside,
    top: above + Math.max(0, ...titles.map((title) => title?.top ?? 0)),
  }
  const edges = { bottom: 0, left: 0, right: 0, top: 0 }
  const take = (isLevel: boolean, width: number) => {
    for (const [i, seat] of seats.entries()) {
      if (seat.isLevel !== isLevel) continue
      seat.space =
        seat.extra.size ?? (titles[i]?.space ?? 0) + labels[i]!.space(width)
      seat.offset = edges[seat.side]
      edges[seat.side] += seat.space
    }
  }

  take(false, 0)
  const [left, right] = overhang(seats, axis, !!scene.zoom)
  // The first label may use the padding of the card, because the labels of the
  // names end there.
  edges.left = Math.max(edges.left + (scene.room?.left ?? 0), left - pad)
  edges.right = Math.max(edges.right, right, scene.room?.right ?? 0)
  let x = pad + sides.left + edges.left
  let across =
    width - (pad + sides.left) - edges.left - (pad + sides.right) - edges.right
  if (margin) [x, across] = [margin.left, width - margin.left - margin.right]
  // Turned labels can need space past the plot, and their reach depends on its
  // place.
  scene.plot = [x, 0, across, 0]
  for (const seat of seats) if (seat.isLevel) setRange(scene, seat)
  const turned = margin ? [] : labels.map((own) => own.reach?.() ?? [0, 0])
  const [before, after] = [0, 1].map((i) =>
    Math.max(0, ...turned.map((ends) => ends[i]!)),
  )
  x += before!
  across = Math.max(across - (before! + after!), 0)
  edges.bottom += scene.hang
  take(true, across)

  scene.foot = edges.bottom
  let y = sides.top + edges.top
  const rest = y + (pad + scene.below) + edges.bottom
  scene.height ??= Math.max(
    natural(seats, sizes.row, width, rest),
    outside.least ? top + outside.least : 0,
  )
  let down = Math.max(scene.height - rest, 0)
  if (margin)
    [y, down] = [margin.top, scene.height - margin.top - margin.bottom]
  scene.plot = [x, y, across, down]
  for (const seat of seats) setRange(scene, seat)
  legend?.(top)
  if (scene.isLevel) scene.press = press
  return () => {
    drawCard(scene)
    for (const [i, seat] of seats.entries()) {
      drawLines(scene, seat)
      if (!seat.track.hidden) labels[i]!.draw()
      titles[i]?.draw()
    }
  }
}

/** Changes the letters of the header, when the theme asks for it. */
export function inCase(
  heading: Chart.Heading,
  types: Pick<Theme.Sizes, 'caption' | 'title'>,
): Chart.Heading {
  const { caption, title } = types
  const [toTitle, toCaption] = ([title, caption] as readonly Theme.Type[]).map(
    ([, , , , toCase]) =>
      (text?: string) =>
        text && toCase ? toCase(text) : text,
  )
  const summary: Chart.Heading['summary'] = (scene) => {
    const show = heading.summary?.(scene)
    return show && ((push) => toCaption!(show(push))!)
  }
  return {
    ...heading,
    subtitle: toCaption!(heading.subtitle),
    summary,
    title: toTitle!(heading.title),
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
 * The labels without options. A short list of names shortens each of them, and
 * a long one leaves some out.
 */
const plainLabels: Axis.Labels = (scene, seat) => {
  const { isExact, isLevel, side, track } = seat
  const { axis, label, padding: pad, row } = sizesOf(scene)
  const {
    hidden,
    scale: { isBand },
  } = track
  const [size, line] = axis
  const limit = row * rowsMax
  return {
    draw() {
      const { labels } = track
      const {
        plot: [, , across],
        width,
      } = scene
      const band = Track.bandOf(track)
      const needed = isLevel ? widest(labels, axis) + 4 : line
      const isCrowded = isBand && needed > band
      const isShort = isLevel && isBand && !labels[12]
      let every = 1
      if (isCrowded && !(isShort && band >= 36))
        every = Math.ceil(
          Math.max(needed / band, isLevel ? labels.length / 7 : 1),
        )
      const right = width - pad
      const beside = besideOf(scene, seat)
      /** The two ends of the last label. */
      let [from, to] = [Infinity, -Infinity]
      for (const [name, value] of labels) {
        const at = Track.px(track, value)
        const half = (isLevel ? Text.width(name, axis) : line) / 2
        // A wide number near the side of a small card has no space, and it
        // cannot move.
        const isLost = isLevel && isExact && (at < half || at + half > width)
        if ((isBand && value % every) || isLost) continue
        const inside = (half: number) => {
          const least = pad + half
          return isLevel && !isExact
            ? Numbers.clamp(at, least, Math.max(right - half, least))
            : at
        }
        let room = isLevel ? across : limit
        if (every < 2 && isShort)
          room =
            Math.min(at + band / 2, right) - Math.max(at - band / 2, pad) - 4
        else {
          const low = inside(half) - half
          const high = low + half * 2 + (isLevel ? 4 : 0)
          if (low < to && from < high) continue
          ;[from, to] = [low, high]
        }
        // A number without its last digits would be another number.
        const text = isExact ? name : Text.fit(name, axis, room)
        if (!text) continue
        if (isLevel) {
          const middle = inside(Text.width(text, axis) / 2)
          writeLabel(scene, text, middle, beside, { 'text-anchor': 'middle' })
        } else {
          const anchor = side === 'left' ? 'end' : undefined
          writeLabel(scene, text, beside, at + size * 0.35, {
            'text-anchor': anchor,
          })
        }
      }
    },
    space() {
      const kept = Track.keptOf(track)
      if (hidden || !kept[0]) return 0
      const most = widest(kept, axis)
      return (isLevel ? line : isBand ? Math.min(most, limit) : most) + label
    },
  }
}

/** Finds the side of each axis, in the order of their first use. */
function seatsOf(scene: Scene.Scene): readonly Axis.Seat[] {
  const seats: Axis.Seat[] = []
  for (const [name, track] of scene.order?.(scene) ??
    Object.entries(scene.tracks)) {
    const isLevel = name < 'y'
    const { isBand } = track.scale
    const first = seats.find((seat) => seat.isLevel === isLevel)
    // Value labels at the end of the plot lie next to the most recent values.
    const preset = isLevel ? 'bottom' : isBand ? 'left' : 'right'
    const { extra = {} } = track
    const side = extra.side ?? (first ? opposite[first.side] : preset)
    const isExact = !isBand && isMeasure(scene, track)
    // One grid is enough for marks that grow in both directions.
    const isFirst = isExact && !(isLevel && seats.some((seat) => seat.isExact))
    seats.push({
      extra,
      isExact,
      isFirst,
      isLevel,
      name,
      offset: 0,
      side,
      space: 0,
      track,
    })
  }
  return seats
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
  seats: readonly Axis.Seat[],
  type: Theme.Type,
  hasRange: boolean,
): [left: number, right: number] {
  let [left, right] = [0, 0]
  for (const {
    extra: { reverse },
    isExact,
    isLevel,
    track,
  } of seats) {
    const { hidden, labels } = track
    if (!isLevel || !isExact || hidden || !labels[0]) continue
    const ends = [labels[0], labels.at(-1)!].map(
      ([text]) => Text.width(text, type) / 2,
    )
    // Any label of a range can reach an end, and the plot must not move when it
    // does.
    if (hasRange) ends.fill(widest(Track.keptOf(track), type) / 2)
    if (reverse) ends.reverse()
    left = Math.max(left, ends[0]!)
    right = Math.max(right, ends[1]!)
  }
  return [left, right]
}

/**
 * Returns a height for a chart without one. Names beside the plot need one row
 * each.
 */
function natural(
  seats: readonly Axis.Seat[],
  row: number,
  width: number,
  rest: number,
): number {
  const rows = seats.map(({ isLevel, track: { names, scale, slots } }) =>
    isLevel || !scale.isBand
      ? 0
      : names.size * Math.sqrt(slots.size || 1) * row,
  )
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
  const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
  const input = event.target as HTMLInputElement
  if (!step) return
  event.preventDefault()
  input.valueAsNumber += step
  input.dispatchEvent(new Event('input'))
}

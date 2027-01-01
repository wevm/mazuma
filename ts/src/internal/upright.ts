/**
 * @module The usual frame: a level base axis below the plot, and the values on
 * the right.
 */
import type * as Axis from '../Axis.js'
import type * as Chart from '../Chart.js'
import type * as Scene from '../Scene.js'
import type * as Theme from '../Theme.js'
import { placeHeader } from './header.js'
import * as Numbers from './numbers.js'
import * as Text from './text.js'
import * as Track from './track.js'

/**
 * The space between the card and its content, and between the plot and its
 * labels.
 */
const pad = 20
const gap = 8

/** The labels of an axis: their size, and the height of their line. */
const type: Theme.Type = [11, 13]
const [size, line] = type

export function upright(
  scene: Scene.Scene,
  heading: Chart.Heading,
): () => void {
  const { hang, shapes, theme, width } = scene
  // This frame has the axes `x` and `y` alone. `Axes.create` brings the others.
  const { x: base, y: values } = scene.tracks as Record<'x' | 'y', Axis.Track>
  const top = placeHeader(scene, heading, pad, 22, [17, 22], [13, 18])
  const legend = heading.legend?.(scene)
  // Value labels at the end of the plot lie next to the most recent values.
  const across = Math.max(
    width - pad * 2 - (Math.max(-gap, ...widthsOf(values)) + gap),
    0,
  )
  const rest =
    top + ((widthsOf(base).length && line + gap) + pad + scene.below + hang)
  scene.height ??= Math.max(width * 0.6, rest + 160)
  // A chart without enough space has an empty plot.
  const down = Math.max(scene.height - rest, 0)
  scene.plot = [pad, top, across, down]
  base.range = [pad, pad + across]
  base.inset?.(base)
  values.range = [down + top, top]
  legend?.(top)
  return () => {
    shapes.push([
      'rect',
      {
        x: 0,
        y: 0,
        width,
        height: scene.height,
        rx: 0,
        fill: theme.background,
      },
    ])
    writeNames(scene, base)
    const { grid = true, hidden } = values
    /** The top of the last label. */
    let last = Infinity
    for (const [text, value] of values.labels) {
      const y = Track.px(values, value)
      if (grid || (!value && !hidden))
        rule(
          scene,
          value ? theme.grid : theme.baseline,
          pad,
          y,
          pad + across,
          y,
        )
      if (hidden || last < y + line / 2) continue
      last = y - line / 2
      write(scene, text, pad + across + gap, y + size * 0.35)
    }
  }
}

/** Returns the widths of the labels of an axis. */
function widthsOf(track: Axis.Track): readonly number[] {
  return track.hidden
    ? []
    : track.labels.map(([text]) => Text.width(text, type))
}

/** Adds a line across the plot. */
function rule(
  scene: Scene.Scene,
  stroke: Theme.Paint,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): void {
  scene.shapes.push(['line', { x1, y1, x2, y2, 'stroke-width': 1, stroke }])
}

/** Adds a label. */
function write(
  scene: Scene.Scene,
  text: string,
  x: number,
  y: number,
  anchor?: string,
): void {
  Text.write(scene, text, x, y, type, {
    'text-anchor': anchor,
    style: 'font-variant-numeric: tabular-nums',
    fill: scene.theme.quiet,
  })
}

/** Places the labels of the base axis: names, dates, or numbers. */
function writeNames(scene: Scene.Scene, track: Axis.Track): void {
  const {
    hang,
    plot: [, y, across, down],
    width,
  } = scene
  const {
    grid,
    hidden,
    labels,
    scale: { isBand },
  } = track
  const band = Track.bandOf(track)
  // A short list names things, and each name matters. A long list is usually a
  // sequence.
  const isShort = isBand && !labels[12]
  const needed =
    widthsOf(track).reduce((most, width) => Math.max(most, width), 0) + 4
  const step =
    isBand && needed > band && !(isShort && band >= 36)
      ? Math.ceil(Math.max(needed / band, labels.length / 7))
      : 0
  const edge = width - pad
  /** Moves the middle of a label so that its ends stay on the card. */
  const inside = (at: number, half: number) =>
    Numbers.clamp(at, pad + half, edge - half)

  /** The right end of the last label, with the space after it. */
  let last = -Infinity
  for (const [name, value] of labels) {
    const at = Track.px(track, value)
    if (grid) rule(scene, scene.theme.grid, at, y, at, y + down)
    // The place among all names decides, so a range does not change it.
    if (hidden || value % step) continue
    let most = across
    if (isShort && !step)
      most = Math.min(at + band / 2, edge) - Math.max(at - band / 2, pad) - 4
    else {
      const half = Text.width(name, type) / 2
      const middle = inside(at, half)
      if (middle - half < last) continue
      last = middle + half + 4
    }
    const text = Text.fit(name, type, most)
    const middle = inside(at, Text.width(text, type) / 2)
    if (text)
      write(scene, text, middle, y + down + hang + gap + size * 0.85, 'middle')
  }
}

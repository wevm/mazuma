/** @module What the axes of both directions share. */
import * as Numbers from './numbers.js'
import type { Scene } from './scene.js'
import * as Text from './text.js'
import * as Track from './track.js'

/** The space between the card and its content, in pixels. */
export const pad = 20

/** The distance from the plot to the labels of an axis. */
export const gap = 8

/** The size of the labels of an axis, and the height of their line. */
export const size = 11
export const line = 13

/** Returns the widths of the labels of an axis. */
export const widthsOf = ({ hidden, labels }: Track.Track): readonly number[] =>
  hidden ? [] : labels.map(([text]) => Text.width(text, size))

/** Adds a line across the plot. */
export function rule(
  { shapes, theme }: Scene, isZero: boolean, x1: number, y1: number, x2: number, y2: number,
): void {
  const stroke = isZero ? theme.baseline : theme.grid
  shapes.push(['line', { x1, y1, x2, y2, 'stroke-width': 1, stroke }])
}

/** Adds a label. */
export const write = (scene: Scene, text: string, x: number, y: number, anchor?: string): void =>
  Text.write(scene, text, x, y, size, {
    'text-anchor': anchor,
    style: 'font-variant-numeric: tabular-nums',
    fill: scene.theme.quiet,
  })

/** Places the labels of a level base axis: names, dates, or numbers. */
export function writeBase(scene: Scene, track: Track.Track): void {
  const { plot: [x, y, across, down], room, width } = scene
  const { grid, hidden, labels, scale: { isBand } } = track
  const band = Track.bandOf(track)
  const lengths = widthsOf(track)
  // A short list names things, and each name matters. A long list is usually a sequence.
  const isShort = isBand && !labels[12]
  const needed = lengths.reduce((most, length) => Math.max(most, length), 0) + 4
  let step = 1
  if (isBand && needed > band && !(isShort && band >= 36))
    step = Math.max(Math.ceil(needed / band), Math.ceil(labels.length / 7))
  const edge = width - pad
  /** Moves the middle of a label so that its ends stay on the card. */
  const inside = (at: number, half: number) => Numbers.clamp(at, pad + half, edge - half)

  /** The right end of the last label, with the space after it. */
  let last = -Infinity
  for (const [i, [name, value]] of labels.entries()) {
    const at = Track.px(track, value)
    if (grid) rule(scene, false, at, y, at, y + down)
    if (hidden || i % step) continue
    let most = across
    if (step < 2 && isShort)
      most = Math.min(at + band / 2, edge) - Math.max(at - band / 2, pad) - 4
    else {
      const half = lengths[i]! / 2
      const middle = inside(at, half)
      if (middle - half < last) continue
      last = middle + half + 4
    }
    const text = Text.fit(name, size, most)
    if (!text) continue
    const middle = inside(at, Text.width(text, size) / 2)
    write(scene, text, middle, y + down + room[2] + gap + size * 0.85, 'middle')
  }
}

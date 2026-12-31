/** @module Values that grow to the right, beside an upright base axis. */
import { gap, line, pad, rule, size, widthsOf, write } from './internal/axis.js'
import type { Direction, Scene } from './internal/scene.js'
import * as Text from './internal/text.js'
import * as Track from './internal/track.js'

/** The height of one name, and the largest width of its label. */
const row = 28
const most = row * 7

/** Lets the values of a mark grow to the right, and puts the names on the left. */
export const level: Direction = (scene, top) => {
  const { below, room, tracks: { x: values, y: base }, width } = scene
  const [level, upright] = [widthsOf(values), widthsOf(base)]
  // Names lie before the bars, and dates lie next to the most recent values.
  const { isBand } = base.scale
  const beside = upright.length && Math.min(Math.max(...upright), most) + gap
  // Half of each outer label of the values lies past the end of their axis.
  const left = Math.max(room[0] + (isBand ? beside : 0), level.length && level[0]! / 2 - pad)
  const right = Math.max(isBand ? 0 : beside, level.length && level.at(-1)! / 2, room[1])
  const rest = top + ((level.length && line + gap) + below + room[2])
  const rows = base.names.size * Math.sqrt(values.names.size || 1) * row
  const natural = isBand ? Math.max(rows, 80) + rest : Math.max(width * 0.6, rest + 160)
  scene.height ??= Math.min(natural, 4096)
  // A chart without enough space has an empty plot.
  const across = Math.max(width - pad - left - pad - right, 0)
  const down = Math.max(scene.height - rest, 0)
  scene.plot = [pad + left, top, across, down]
  values.range = [pad + left, pad + left + across]
  // Values grow up, and names read down.
  base.range = isBand ? [top, down + top] : [down + top, top]
  base.inset?.()
  scene.press = press
  return () => {
    writeValues(scene, values)
    writeNames(scene, base)
  }
}

function writeValues(scene: Scene, values: Track.Track): void {
  const { plot: [, y, , down], room, width } = scene
  const { grid = true, hidden } = values
  let last = -Infinity
  for (const [text, value] of values.labels) {
    const at = Track.px(values, value)
    const half = Text.width(text, size) / 2
    if (grid || (!value && !hidden)) rule(scene, !value, at, y, at, y + down)
    // A wide number near the side of a small card has no space, and it cannot move.
    if (hidden || at < half || at + half > width || at - half < last) continue
    last = at + half + 4
    write(scene, text, at, y + down + room[2] + gap + size * 0.85, 'middle')
  }
}

function writeNames(scene: Scene, base: Track.Track): void {
  const { plot: [x, , across] } = scene
  const { isBand } = base.scale
  const step = isBand ? Math.ceil(line / Track.bandOf(base)) : 1
  /** The two ends of the last label. Names read down, and other values grow up. */
  let [from, to] = [Infinity, -Infinity]
  for (const [i, [name, value]] of base.labels.entries()) {
    const at = Track.px(base, value)
    if (base.grid) rule(scene, false, x, at, x + across, at)
    if (base.hidden || i % step || (at - line / 2 < to && from < at + line / 2)) continue
    from = at - line / 2
    to = at + line / 2
    const left = isBand ? x - gap : x + across + gap
    const text = Text.fit(name, size, most)
    if (text) write(scene, text, left, at + size * 0.35, isBand ? 'end' : undefined)
  }
}

/**
 * Moves down the names with the arrow keys. The arrows of a slider count up, and browsers disagree
 * about a slider that stands upright.
 */
function press(event: KeyboardEvent): void {
  const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
  const input = event.target as HTMLInputElement
  if (!step) return
  event.preventDefault()
  input.valueAsNumber += step
  input.dispatchEvent(new Event('input'))
}

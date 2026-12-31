/** @module Values that grow up, over a level base axis. */
import { gap, line, pad, rule, size, widthsOf, write, writeBase } from './axis.js'
import type { Direction } from './scene.js'
import * as Track from './track.js'

/** The direction of a chart without another one. */
export const upright: Direction = (scene, top) => {
  const { below, room, tracks: { x: base, y: values }, width } = scene
  // Value labels at the end of the plot lie next to the most recent values.
  const across = Math.max(width - pad * 2 - (Math.max(-gap, ...widthsOf(values)) + gap), 0)
  const rest = top + ((widthsOf(base).length && line + gap) + below + room[2])
  scene.height ??= Math.max(width * 0.6, rest + 160)
  // A chart without enough space has an empty plot.
  const down = Math.max(scene.height - rest, 0)
  scene.plot = [pad, top, across, down]
  base.range = [pad, pad + across]
  base.inset?.()
  values.range = [down + top, top]
  return () => {
    writeBase(scene, base)
    const { grid = true, hidden, labels } = values
    /** The top of the last label. */
    let last = Infinity
    for (const [text, value] of labels) {
      const y = Track.px(values, value)
      if (grid || (!value && !hidden)) rule(scene, !value, pad, y, pad + across, y)
      if (hidden || last < y + line / 2) continue
      last = y - line / 2
      write(scene, text, pad + across + gap, y + size * 0.35)
    }
  }
}

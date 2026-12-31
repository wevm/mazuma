/** @module Signs at the active position. Bars show it by themselves, and lines need a rule. */
import { make } from './internal/dom.js'
import { entriesOf } from './internal/scene.js'
import { circle } from './internal/symbol.js'
import type { Part, Stage } from './internal/stage.js'

/** Draws a line through the plot, and a point on each line. */
function draw({ positions, root, scene }: Stage, index: number): void {
  const { direction, plot: [left, top, across, down], series, theme } = scene
  const picture = root.firstElementChild!
  picture.querySelector('g')?.remove()
  const entries = entriesOf(scene).filter((entry) => entry.at === positions[index])
  if (!entries[0]) return
  const [x, y] = entries[0].box!
  const ends = direction
    ? { x1: left, y1: y, x2: left + across, y2: y }
    : { x1: x, y1: top, x2: x, y2: top + down }
  const group = picture.appendChild(make(['g', {}]))
  group.append(make(['line', { ...ends, 'stroke-width': 1.5, stroke: theme.baseline }]))
  for (const { box, series: place, shape } of entries) {
    if (shape) continue
    const { fill, symbol = circle } = series[place]!
    const style = { 'stroke-width': 1.5, stroke: theme.background, fill }
    group.append(make(symbol(box![0], box![1], 10, style)))
  }
}

/** Marks the active position with a line and with the points of the lines. It needs a tooltip. */
export const ruleCursor = (): Part => (stage) => {
  const { select } = stage
  stage.select = (index) => {
    draw(stage, index)
    return select!(index)
  }
  return () => {}
}

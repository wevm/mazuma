/** @module Signs at the active position. Bars show it by themselves, and lines need a rule. */
import type { Part, Stage } from './chart.js'
import { make } from './internal/dom.js'
import { entriesOf } from './internal/scene.js'
import { circle } from './internal/symbol.js'
import * as Track from './internal/track.js'
import type { Shape } from './internal/types.js'

/** Draws a line through the plot, and a point on each line. */
function draw({ positions, root, scene }: Stage, index: number): void {
  const { isLevel, plot: [left, top, across, down], series, sources: [source], theme } = scene
  const picture = root.lastElementChild!
  picture.querySelector('g')?.remove()
  const position = positions[index]
  if (position === undefined) return
  const at = Track.px(source![0], position)
  const ends = isLevel
    ? { x1: left, y1: at, x2: left + across, y2: at }
    : { x1: at, y1: top, x2: at, y2: top + down }
  const shapes: Shape[] = [['line', { ...ends, 'stroke-width': 1.5, stroke: theme.baseline }]]
  for (const { at, box, series: place, shape } of entriesOf(scene)) {
    if (shape || at !== position) continue
    const { fill, symbol = circle } = series[place]!
    const style = { 'stroke-width': 1.5, stroke: theme.background, fill }
    shapes.push(symbol(box![0], box![1], 10, style))
  }
  picture.append(make(['g', {}, shapes]))
}

/** Marks the active position with a line and with the points of the lines. It needs a tooltip. */
export const ruleCursor = (): Part => (stage) => {
  const { select } = stage
  stage.select = (index) => {
    draw(stage, index)
    return select!(index)
  }
}

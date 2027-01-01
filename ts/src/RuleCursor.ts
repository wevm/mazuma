/**
 * @module Signs at the active position. Bars show it by themselves, and lines
 * need a rule.
 */
import type * as Chart from './Chart.js'
import * as Marker from './Marker.js'
import type * as Scene from './Scene.js'
import { make } from './internal/dom.js'
import { entriesOf } from './internal/scene.js'
import * as Track from './internal/track.js'

/**
 * Marks the active position with a line and with the points of the lines. It
 * needs a tooltip. A panel has a sign of its own.
 *
 * @example
 * ```ts
 * import { Chart, Line, RuleCursor, Tooltip } from '@wevm/sanguine'
 *
 * Chart.mount(document.body, {
 *   data: [
 *     { day: 'Mon', visits: 1204 },
 *     { day: 'Tue', visits: 1377 },
 *   ],
 *   marks: [Line.create({ x: 'day', y: 'visits' })],
 *   parts: [Tooltip.create(), RuleCursor.create()],
 * })
 * ```
 *
 * @returns A part for `parts` of a chart, after the tooltip.
 */
export function create(): Chart.Part {
  return (stage) => {
    const { select } = stage
    let sign: Element | undefined
    stage.select = (...target) => {
      sign?.remove()
      sign = draw(stage, target[0])
      return select?.(...target) ?? ''
    }
  }
}

/** Draws a line through the plot, and a point on each line. */
function draw(stage: Chart.Stage, index: number): Element | undefined {
  const { positions, root, scene } = stage
  const {
    isLevel,
    plot: [left, top, across, down],
    round,
    series,
    sources: [source],
    theme,
  } = scene
  const position = positions[index]
  // A chart without straight axes has no line through its plot.
  if (!source || round || position === undefined) return undefined
  const at = Track.px(source[0], position)
  const ends = isLevel
    ? { x1: left, y1: at, x2: left + across, y2: at }
    : { x1: at, y1: top, x2: at, y2: top + down }
  const shapes: Scene.Shape[] = [
    ['line', { ...ends, 'stroke-width': 1.5, stroke: theme.baseline }],
  ]
  for (const { at, box, series: place, shape } of entriesOf(scene)) {
    if (shape || !box || at !== position) continue
    const { fill, symbol = Marker.circle } = series[place] ?? {}
    const style = { 'stroke-width': 1.5, stroke: theme.background, fill }
    shapes.push(symbol(box[0], box[1], 10, style))
  }
  return root.lastElementChild?.appendChild(make(['g', {}, shapes]))
}

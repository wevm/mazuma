/** @module Writes the words of the active position, and lifts its marks. They change at once. */
import { add, mark } from './dom.js'
import { readings, type Stage, shape, stop } from './stage.js'

/** Writes the panel. One value is large, a few stand side by side, and others make a list. */
export function write(stage: Stage): void {
  const { data, isCallout, panel, row } = stage
  const [, , title, total, values] = stop(stage)
  const isOne = values.length < 2 && data.series.length < 2
  const look = isCallout ? ' sg-large sg-callout' : isOne ? ' sg-large' : ''
  panel.className = `sg-panel${look}`
  panel.textContent = ''

  if (title) add(panel, 'header', title)
  if (total) add(panel.firstElementChild!, 'b', total)
  const list = add(panel, 'div')
  values.forEach(([place, text, , , , , , own], i) => {
    const series = data.series[place]
    const line = add(list, 'p')
    if (row === i) line.className = 'sg-row'
    if (!isOne) {
      const name = add(line, 'i')
      if (series && !own) {
        name.innerHTML = '<svg viewBox="-6 -6 12 12"/>'
        mark(name.firstElementChild!, series[1], series[2])
      }
      name.append(own ?? series?.[0] ?? '')
    }
    add(line, 'b', text)
  })
}

/** Copies the active marks above the veil, and adds a point for each line. */
export function lift(stage: Stage): void {
  const { data, lifted, points, row } = stage
  lifted.textContent = points.textContent = ''
  readings(stage).forEach(([place, , , , , , at], i) => {
    const series = data.series[place]
    if (at > 0) {
      const copy = shape(stage, at).cloneNode(true) as Element
      if (data.veil && row !== null && row !== i) copy.classList.add('sg-dim')
      lifted.append(copy)
    }
    if (at < 0) mark(points, series![1], series![2])
  })
}

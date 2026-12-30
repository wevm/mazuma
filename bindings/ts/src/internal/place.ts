/** @module Decides where the cursor and the panel go, and draws them on their way. */
import * as Curve from './curve.js'
import { clamp, set } from './dom.js'
import { readings, type Stage, scale, shape, stop } from './stage.js'

/** The cursor in pixels of the drawing, and the corner of the panel in CSS pixels. */
export type Position = readonly number[]

/** Returns the goal for the active stop. */
export function find(stage: Stage): Position {
  const { data, isCallout, panel, root } = stage
  const [x, y, , , values] = stop(stage)
  const [left, top, width, height] = data.plot
  const k = scale(stage)
  const { offsetHeight, offsetWidth } = panel
  const edge = root.clientWidth - offsetWidth
  const isAlong = data.shared && data.level
  const isAcross = data.shared && !data.level
  const cx = isAcross ? Math.max(...values.map((value) => value[4])) : x
  const cy = isAlong ? Math.min(...values.map((value) => value[5])) : y
  if (isCallout) {
    const at = clamp(x * k - offsetWidth / 2, 0, edge)
    const above = top * k - offsetHeight - 8
    clear(stage, at - 8, at + offsetWidth + 8, above)
    return [cx, cy, at, above]
  }

  // A label can lie right after a level bar. The panel then covers all of it, and not a part.
  const away = !data.veil ? 12 : data.level ? 12 + data.band * 0.4 * k : 4
  const isRight = isAcross || x < left + width / 2
  const px = cx * k + (isRight ? away : -away - offsetWidth)
  const py = isAlong ? cy * k - 12 : cy * k - offsetHeight / 2
  const low = Math.max(top * k, (top + height) * k - offsetHeight)
  return [cx, cy, clamp(px, 0, edge), clamp(py, top * k, low)]
}

/** Hides the texts under a callout. The callout always replaces the key number. */
function clear(stage: Stage, left: number, right: number, top: number): void {
  const k = scale(stage)
  for (const place of stage.data.head) {
    const text = shape(stage, place)
    const { height, width, x, y } = text.getBBox()
    const isCovered = x * k < right && (x + width) * k > left && (y + height) * k > top
    text.style.opacity = place < 0 || isCovered ? '0' : ''
  }
}

/** Draws the cursor, the points, and the panel at one position of their way. */
export function paint(stage: Stage, position: Position, curves: Curve.Cache): void {
  const { band, data, isCallout, line, panel, points } = stage
  const [cx, cy, px, py] = position as [number, number, number, number]
  const [x, y, width, height] = data.plot
  const { cursor, level } = data
  panel.style.transform = `translate(${px}px,${py}px)`

  const top = isCallout ? (py + panel.offsetHeight) / scale(stage) : y
  const low = data.veil && isCallout ? Math.max(cy, top) : y + height
  const down = `M${cx} ${top}V${low}`
  const across = `M${x} ${cy}h${width}`
  const isCross = cursor === 'cross'
  const isRule = isCross || cursor === 'rule'
  set(line, {
    d: isRule ? (isCross || level ? down : '') + (isCross || !level ? across : '') : '',
  })
  const half = data.band / 2
  const area = level
    ? `M${cx - half} ${y}h${data.band}v${height}h${-data.band}`
    : `M${x} ${cy - half}v${data.band}h${width}v${-data.band}`
  set(band, { d: cursor === 'band' ? area : '' })

  const lines = readings(stage).filter((value) => value[6] < 0)
  lines.forEach((value, i) => {
    const mark = shape(stage, value[6])
    // A point stays on its line between two values, so it never shows a false one.
    const own = level ? value[5] : value[4]
    const along = data.shared ? Curve.find(curves, mark, level ? cx : cy, !!level) ?? own : 0
    const at = !data.shared ? [cx, cy] : level ? [cx, along] : [along, cy]
    set(points.children[i]!, { transform: `translate(${at})` })
  })
}

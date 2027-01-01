// Gives the converted round charts the paint of their examples. A style
// function returns the paint that the recording holds for each shape. Three
// examples draw shapes of their own.

import type { Chart, Mark } from '../file.js'
import type { Drawn } from './drawn.js'
import type { Recorded, Shape } from './round_charts.js'
import { valuesOf } from './round_shapes.js'

/**
 * Writes a color with its opacity, because a style has no opacity for the line
 * alone.
 */
function toColor(color: string, opacity = 1): string {
  return opacity === 1
    ? color
    : color.replace(/rgb\((.*)\)/, `rgba($1, ${opacity})`)
}

/** Returns the paint of a recorded shape. */
function toStyle(shape: Shape): object {
  const {
    fill = 'none',
    fill_opacity = 1,
    opacity = 1,
    stroke = 'none',
  } = shape
  const color = toColor(stroke, shape.stroke_opacity)
  const line = { stroke: color, stroke_width: shape.stroke_width ?? 1 }
  return { fill, fill_opacity, opacity, ...(stroke === 'none' ? {} : line) }
}

/** The colors of the examples that draw their own shapes. */
const colors = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042']

/** Fills a slice with a gradient that starts at the center of the circle. */
function radiate({ d, outer, row, x, y }: Drawn): string {
  const place = `cx="${x}" cy="${y}" r="${outer}" gradientUnits="userSpaceOnUse"`
  const stops = [0, 0.8].map(
    (opacity, i) =>
      `<stop offset="${i}" stop-color="${colors[row]}" stop-opacity="${opacity}"/>`,
  )
  return (
    `<defs><radialGradient id="radiate-${row}" ${place}>${stops.join('')}</radialGradient></defs>` +
    `<path d="${d}" fill="url(#radiate-${row})"/>`
  )
}

/** Fills the last slice with squares, and leaves the others to the style. */
function check({ d, row }: Drawn): string | null {
  if (row !== 5) return null
  const tile = '<rect width="5" height="5" fill="#000"/>'
  return (
    `<defs><pattern id="check" width="10" height="10" patternUnits="userSpaceOnUse">${tile}` +
    `</pattern></defs><path d="${d}" fill="url(#check)" stroke="#fff"/>`
  )
}

/** Draws a needle as a line with a circle at its center. */
const point = ({ tip_x, tip_y, x, y }: Drawn) =>
  `<circle cx="${x}" cy="${y}" r="5" fill="#d0d000"/>` +
  `<path d="M${x} ${y}L${tip_x} ${tip_y}" stroke="#d0d000" stroke-width="2"/>`

/**
 * Draws the second slice as the active one: a ring around it, and a line to its
 * words.
 */
function activate({
  d,
  end,
  inner,
  outer,
  row,
  start,
  x,
  y,
}: Drawn): string | null {
  if (row !== 1) return null
  const at = (angle: number, radius: number) => {
    const turn = (-angle * Math.PI) / 180
    return [x + radius * Math.cos(turn), y + radius * Math.sin(turn)] as const
  }
  if (inner >= outer) return null
  const [near, far] = [outer + 6, outer + 10]
  const ring =
    `M${at(start, far)}A${far} ${far} 0 0 0 ${at(end, far)}` +
    `L${at(end, near)}A${near} ${near} 0 0 1 ${at(start, near)}Z`
  const middle = (start + end) / 2
  const [tip, bend] = [at(middle, outer + 10), at(middle, outer + 30)]
  const last = [bend[0] + (bend[0] >= x ? 22 : -22), bend[1]] as const
  return (
    `<g fill="#808080"><path d="${d}"/><path d="${ring}"/>` +
    `<path d="M${tip}L${bend}L${last}" fill="none" stroke="#808080"/>` +
    `<circle cx="${last[0]}" cy="${last[1]}" r="2"/></g>`
  )
}

/** The shapes that an example draws by itself. */
const shapes: Readonly<Record<string, object>> = {
  Cell__CellPieExample: { shape: check },
  PieChart__CustomActiveShapePieChart__active: { shape: activate },
  PieChart__PieChartWithNeedle: { shape: point },
  PieChart__PieWithGradient: { shape: radiate },
}

/**
 * Returns the shapes that the picture of a name shows. A click changes them.
 */
function find(name: string, recorded: Recorded): readonly Shape[] {
  if (
    name === 'RadialBarChart__RadialBarChartClickToFocusLegendExample__active'
  )
    return valuesOf(recorded.clicks![8]!.shapes)
  if (name === 'TreeMap__NestedTreemap__active')
    return valuesOf(recorded.clicks![2]!.shapes)
  return valuesOf(recorded.shapes)
}

/**
 * Puts the paint of a picture on a converted chart, and removes its text, its
 * axes, and its grid. An example with several labels on one shape has a mark
 * for each of them, and one is enough here.
 */
export function paint(name: string, chart: Chart, recorded: Recorded): Chart {
  const looks = find(name, recorded)
  let next = 0
  const style = () => toStyle(looks[next++]!)
  const used = name.startsWith('Label__')
    ? chart.marks.slice(0, 1)
    : chart.marks
  const marks = used.flatMap((mark): Mark[] => {
    if (mark.type === 'text') return []
    // The needle draws itself, and its example records another pie below it.
    if (mark.type === 'needle') return [{ ...mark, ...shapes[name] } as Mark]
    const own = name.endsWith('Needle') ? {} : shapes[name]
    return [{ ...mark, ...own, label: false, style } as Mark]
  })
  const hide = (axis: object = {}) => ({ ...axis, grid: false, hidden: true })
  const { x, y } = (chart['axes'] ?? {}) as {
    readonly x?: object | undefined
    readonly y?: object | undefined
  }
  return { ...chart, axes: { x: hide(x), y: hide(y) }, marks } as Chart
}

/** @module Places a chart for a host that paints it itself. */
import type { Chart } from './chart.js'
import { place } from './internal/layout.js'
import type { Scene } from './internal/types.js'

/**
 * Returns what a chart draws and where: its shapes in their order, its axes, and its values. A
 * shape has the names of SVG, and a color for light and for dark pages.
 */
export function layout(chart: Chart): Scene {
  return place(chart, chart.width ?? 640)
}

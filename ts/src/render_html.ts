/** @module Draws a chart as HTML that a client takes over. */
import type { Chart } from './chart.js'
import { place } from './internal/layout.js'
import * as Markup from './internal/markup.js'

/**
 * Draws a chart for the page of a server. `hydrate` makes it respond in the browser. Its colors
 * follow the property `color-scheme` of the page. When `width` of the chart is the width of its
 * element, the browser keeps the picture. With another width, it draws the chart once more.
 */
export function renderHtml(chart: Chart): string {
  return Markup.write(place(chart, chart.width ?? 640))
}

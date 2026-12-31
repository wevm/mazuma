/** @module The first picture of a chart from a server. The bundle of a browser holds no copy. */
import type { Chart } from '../chart.js'
import { render } from '../render.js'

/** Draws a chart as SVG that follows the width of its element. */
export const picture = (chart: Chart): string =>
  render(chart).replace(/ width="[^"]*" height="[^"]*"/, ' style="display:block;width:100%"')

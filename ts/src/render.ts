/** @module Draws a chart as text. */
import type { Chart } from './chart.js'
import { layout } from './internal/layout.js'
import * as Svg from './internal/svg.js'

export declare namespace render {
  type Options = {
    /** The colors. `auto` follows the setting of the reader. @default 'auto' */
    readonly appearance?: Svg.Appearance | undefined
  }
}

/** Draws a chart as SVG. It needs no browser. */
export function render(chart: Chart, options: render.Options = {}): string {
  return Svg.write(layout(chart, chart.width ?? 640), options.appearance)
}

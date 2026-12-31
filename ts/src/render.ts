/** @module Draws a chart as text. */
import type { Chart } from './chart.js'
import { place } from './internal/layout.js'
import * as Svg from './internal/svg.js'

/** Draws a chart as SVG. It needs no browser. */
export function render(chart: Chart, options: render.Options = {}): string {
  return Svg.write(place(chart, chart.width ?? 640), options.appearance)
}

export declare namespace render {
  type Options = {
    /** The colors. `auto` follows the setting of the reader. @default 'auto' */
    readonly appearance?: Svg.Appearance | undefined
  }
}

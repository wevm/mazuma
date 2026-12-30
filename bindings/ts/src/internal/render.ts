/** @module Draws a chart that can hold functions. */
import type { Chart } from '../chart.js'
import * as Core from './core.js'
import * as Custom from './custom.js'

export declare namespace render {
  type Options = Omit<Core.draw.Options, 'chart' | 'output'> & {
    readonly as: 'html' | 'svg'
    /** The chart, or its JSON without functions. */
    readonly chart: Chart | string
    /** Receives the marks with functions. */
    readonly onSlots?: ((slots: readonly Custom.Slot[]) => void) | undefined
    readonly toText?: Custom.apply.Options['toText']
  }
  type ErrorType = Core.draw.ErrorType | Custom.apply.ErrorType
}

/** Draws the chart, and then runs its functions. */
export function render(options: render.Options): string {
  const { appearance, as, chart, onSlots, toText, ...rest } = options
  if (typeof chart === 'string') return Core.draw({ ...rest, appearance, chart, output: as })
  const { json, painters } = Custom.split(chart)
  const text = Core.draw({ ...rest, appearance, chart: json, output: as })
  if (!painters) return text
  const marks = Core.draw({ ...rest, appearance, chart: json, output: 'marks' })
  const slots = Custom.read(chart, painters, marks)
  onSlots?.(slots)
  return Custom.apply({ appearance, painters, slots, text, toText })
}

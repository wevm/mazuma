/** @module Colors that stay with their names while a chart is on the page. */
import type * as Chart from './Chart.js'
import * as Legend from './Legend.js'

/**
 * Keeps the color of each name when the data changes. A new name takes the
 * first place in the palette that no name of the chart has. A name that comes
 * back takes its color, when no other name took it.
 *
 * @example
 * ```ts
 * import { Bar, Chart, KeepColors } from '@wevm/sanguine'
 *
 * const marks = [Bar.create({ fill: 'method', x: 'month', y: 'revenue' })]
 * const chart = Chart.mount(document.body, {
 *   data: [
 *     { method: 'Card', month: 'Jan', revenue: 41200 },
 *     { method: 'Bank', month: 'Jan', revenue: 12700 },
 *   ],
 *   marks,
 *   parts: [KeepColors.create()],
 * })
 * // Bank keeps the second color.
 * chart.update({
 *   data: [{ method: 'Bank', month: 'Feb', revenue: 9800 }],
 *   marks,
 * })
 * ```
 *
 * @returns A part for `parts` of a chart.
 */
export function create(): Chart.Part {
  return (stage) => {
    const { draw } = stage
    let order: readonly string[] = []
    stage.draw = (chart) =>
      draw(chart && { ...chart, legend: Legend.named(order, chart.legend) })
    return () => {
      const { series } = stage.scene
      const names = [...order]
      // Two series can have one name, and only the first one keeps the place.
      for (const [i, { hue = i, name }] of series.entries())
        names[hue] =
          series.findIndex((own) => own.name === name) === i
            ? name
            : `${name} ${i}`
      // No name has this form, so it stands for a place that is free.
      order = Array.from(names, (name, i) => name ?? `\0${i}`)
    }
  }
}

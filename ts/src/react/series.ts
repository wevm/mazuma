/** @module The series of the chart, for a legend of an app inside `<Chart>`. */
import { useChart } from './context.js'

/**
 * Returns the name and the color of each series, for a legend of an app.
 *
 * @example
 * ```tsx
 * import { Chart, Line, useSeries } from '@wevm/sanguine/react'
 *
 * function Names() {
 *   return useSeries().map(({ color, name }) => (
 *     <b key={name} style={{ color }}>
 *       {name}
 *     </b>
 *   ))
 * }
 *
 * export function Visits() {
 *   return (
 *     <Chart
 *       data={[
 *         { day: 'Mon', direct: 12, search: 30 },
 *         { day: 'Tue', direct: 48, search: 22 },
 *       ]}
 *     >
 *       <Line x="day" y={['direct', 'search']} />
 *       <Names />
 *     </Chart>
 *   )
 * }
 * ```
 *
 * @returns The series in the order of the legend. A color has a light and a
 * dark form for CSS.
 */
export function useSeries(): readonly useSeries.Series[] {
  return useChart().scene.series.map(({ fill, name }) => ({
    color: `light-dark(${fill.slice(0, 2)})`,
    name,
  }))
}

export declare namespace useSeries {
  type ErrorType = useChart.ErrorType
  type Series = {
    /** The color for CSS. */
    readonly color: string
    /** The name in the legend. */
    readonly name: string
  }
}

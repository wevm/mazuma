/** @module An axis of the chart, for a component inside `<Chart>`. */
import * as Scene from '../Scene.js'
import { useChart } from './context.js'

/**
 * Returns the scale of an axis in pixels of the chart.
 *
 * @example
 * ```tsx
 * import { Bar, Chart, useScale } from '@wevm/sanguine/react'
 *
 * function Launch() {
 *   const left = useScale('x')?.px('Feb')
 *   return <b style={{ left, position: 'absolute' }}>Launch</b>
 * }
 *
 * export function Revenue() {
 *   return (
 *     <Chart
 *       data={[
 *         { month: 'Jan', revenue: 41200 },
 *         { month: 'Feb', revenue: 38900 },
 *       ]}
 *     >
 *       <Bar x="month" y="revenue" />
 *       <Launch />
 *     </Chart>
 *   )
 * }
 * ```
 *
 * @param name - The name of the axis, such as `x` or `y2`.
 * @returns The scale, or `undefined` when no mark uses the axis.
 */
export function useScale(name: string): Scene.AxisScale | undefined {
  return Scene.scaleOf(useChart().scene, name)
}

export declare namespace useScale {
  type ErrorType = useChart.ErrorType
}

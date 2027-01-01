/** @module The area of the marks, for a component inside `<Chart>`. */
import { useChart } from './context.js'

/**
 * Returns the area of the marks in pixels of the chart.
 *
 * @example
 * ```tsx
 * import { Bar, Chart, usePlot } from '@wevm/sanguine/react'
 *
 * function Frame() {
 *   const { height, width, x, y } = usePlot()
 *   return (
 *     <svg style={{ height: '100%', width: '100%' }}>
 *       <rect
 *         fill="none"
 *         height={height}
 *         stroke="silver"
 *         width={width}
 *         x={x}
 *         y={y}
 *       />
 *     </svg>
 *   )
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
 *       <Frame />
 *     </Chart>
 *   )
 * }
 * ```
 *
 * @returns The corner of the area, and its size.
 */
export function usePlot(): usePlot.Plot {
  const [x, y, width, height] = useChart().scene.plot
  return { height, width, x, y }
}

export declare namespace usePlot {
  type ErrorType = useChart.ErrorType
  type Plot = {
    /** The height of the area. */
    readonly height: number
    /** The width of the area. */
    readonly width: number
    /** The left edge of the area. */
    readonly x: number
    /** The top edge of the area. */
    readonly y: number
  }
}

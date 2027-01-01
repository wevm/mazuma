/** @module The visible range of the chart, for a component inside `<Chart>`. */
import type * as Chart from '../Chart.js'
import { useChart } from './context.js'

/**
 * Returns the range that the chart shows, and a function that moves it. The
 * chart needs `<Explore>`.
 *
 * @example
 * ```tsx
 * import { Axes } from '@wevm/sanguine'
 * import {
 *   Chart,
 *   Explore,
 *   Line,
 *   Tooltip,
 *   useZoom,
 * } from '@wevm/sanguine/react'
 *
 * function Reset() {
 *   const [visible, zoom] = useZoom()
 *   return (
 *     <button
 *       disabled={!visible?.isZoomed}
 *       onClick={() => zoom(null)}
 *       style={{ pointerEvents: 'auto' }}
 *       type="button"
 *     >
 *       Show every day
 *     </button>
 *   )
 * }
 *
 * export function Visits() {
 *   return (
 *     <Chart
 *       axes={Axes.zoom({ range: ['Mon', 'Tue'] })}
 *       data={[
 *         { day: 'Mon', visits: 1204 },
 *         { day: 'Tue', visits: 1377 },
 *         { day: 'Wed', visits: 1291 },
 *       ]}
 *     >
 *       <Line x="day" y="visits" />
 *       <Tooltip />
 *       <Explore />
 *       <Reset />
 *     </Chart>
 *   )
 * }
 * ```
 *
 * @returns The visible range, or `undefined` for a chart that does not zoom,
 * and the function that moves it. `null` shows all the data.
 */
export function useZoom(): readonly [
  visible: Chart.Visible | undefined,
  zoom: (range: Chart.Range | null) => void,
] {
  const { stage } = useChart()
  return [stage?.zoom?.(), (range) => stage?.zoom?.(range)]
}

export declare namespace useZoom {
  type ErrorType = useChart.ErrorType
}

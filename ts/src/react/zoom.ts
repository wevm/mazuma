/** @module The visible range of the chart, for a component inside `<Chart>`. */
import type * as Chart from '../Chart.js'
import { useChart } from './context.js'

/**
 * Returns the range that the chart shows, and a function that moves it. `null`
 * shows all the data. The range is `undefined` for a chart without a part that
 * zooms.
 */
export function useZoom(): readonly [
  visible: Chart.Visible | undefined,
  zoom: (range: Chart.Range | null) => void,
] {
  const { stage } = useChart()
  return [stage?.zoom?.(), (range) => stage?.zoom?.(range)]
}

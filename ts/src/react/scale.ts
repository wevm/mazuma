/** @module An axis of the chart, for a component inside `<Chart>`. */
import { type AxisScale, scaleOf } from '../scale_of.js'
import { useChart } from './context.js'

/** Returns the scale of an axis, such as `x` or `y2`, in pixels of the chart. */
export function useScale(name: string): AxisScale | undefined {
  return scaleOf(useChart().scene, name)
}

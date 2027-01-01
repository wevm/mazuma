/** @module An axis of the chart, for a component inside `<Chart>`. */
import * as Scene from '../Scene.js'
import { useChart } from './context.js'

/**
 * Returns the scale of an axis, such as `x` or `y2`, in pixels of the chart.
 */
export function useScale(name: string): Scene.AxisScale | undefined {
  return Scene.scaleOf(useChart().scene, name)
}

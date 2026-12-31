/** @module The area of the marks, for a component inside `<Chart>`. */
import { useChart } from './context.js'

/** Returns the area of the marks in pixels of the chart. */
export function usePlot(): usePlot.Plot {
  const [x, y, width, height] = useChart().scene.plot
  return { height, width, x, y }
}

export declare namespace usePlot {
  type Plot = {
    readonly height: number
    readonly width: number
    readonly x: number
    readonly y: number
  }
}

/** @module The series of the chart, for a legend of an app inside `<Chart>`. */
import { useChart } from './context.js'

/** Returns the name and the color of each series. */
export function useSeries(): readonly {
  readonly color: string
  readonly name: string
}[] {
  return useChart().scene.series.map(({ fill, name }) => ({
    color: `light-dark(${fill.slice(0, 2)})`,
    name,
  }))
}

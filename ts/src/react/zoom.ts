/** @module The visible range of the chart, for a component inside `<Chart>`. */
import { useChart } from './context.js'

export declare namespace useZoom {
  /** An end of a range: a value of the axis, a name, a date, or `null` for the end of the data. */
  type Edge = Date | number | string | null
  type Ends = readonly [from: Edge, to: Edge]
  /** Two ends in any order, or two of them for each axis. */
  type Range = Ends | { readonly x?: Ends | undefined; readonly y?: Ends | undefined }
  /** The visible part. A name has its place in the data, from 0. */
  type Visible = {
    /** Whether a gesture, or the motion after it, moves the range. */
    readonly isMoving: boolean
    readonly isZoomed: boolean
    readonly x?: readonly [from: number, to: number]
    readonly y?: readonly [from: number, to: number]
  }
}

/** The stage of a chart with a part that zooms. */
type Stage = { readonly zoom?: (range?: useZoom.Range | null) => useZoom.Visible | undefined }

/**
 * Returns the range that the chart shows, and a function that moves it. `null` shows all the data.
 * The range is `undefined` for a chart without a part that zooms.
 */
export function useZoom(): readonly [
  visible: useZoom.Visible | undefined, zoom: (range: useZoom.Range | null) => void,
] {
  const stage = useChart().stage as Stage | undefined
  return [stage?.zoom?.(), (range) => stage?.zoom?.(range)]
}

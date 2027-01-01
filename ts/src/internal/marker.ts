/** @module The shape of the dots of each series. */
import * as Marker from '../Marker.js'

/** Lines keep different symbols, because color alone is not enough. */
export function markerOf(series: number): Marker.Marker {
  return [Marker.circle, Marker.square, Marker.diamond, Marker.triangle][
    series % 4
  ]!
}

/** @module The shape of the dots of each series. */
import * as Marker from '../Marker.js'

/** Lines keep different symbols, because color alone is not enough. */
export function markerOf(series: number): Marker.Marker {
  const markers = [
    Marker.circle,
    Marker.square,
    Marker.diamond,
    Marker.triangle,
  ]
  return markers[series % 4] ?? Marker.circle
}

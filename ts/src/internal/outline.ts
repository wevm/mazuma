/** @module Draws a point from the corners of its outline. */
import * as Curve from '../Curve.js'
import type * as Marker from '../Marker.js'
import type { Point } from './path.js'

/**
 * Returns a symbol from the corners of its outline. They depend on the area.
 */
export function outline(
  corners: (area: number) => readonly Point[],
): Marker.Marker {
  return (x, y, diameter, style) => {
    const points = corners((Math.PI * diameter * diameter) / 4)
    const d = `${Curve.straight(points.map(([dx, dy]) => [x + dx, y + dy]))}Z`
    return ['path', { d, ...style }]
  }
}

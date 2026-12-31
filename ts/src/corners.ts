/** @module Round corners of the slices of a circle. */
import type { Point } from './curve.js'
import * as Circle from './internal/circle.js'

/**
 * Rounds the corners of each slice, as far as they fit. Without a radius in pixels, they follow the
 * bars of the theme.
 */
export function corners(own?: number): Circle.Corners {
  return {
    bend(
      center,
      radius,
      { along, distance, turn },
      edge,
      way,
      half,
      isToArc,
      sign,
    ) {
      const onEdge = Circle.aside(center, along, edge, half * way)
      const angle = edge + turn * way
      const onArc = Circle.polar(center, radius, angle)
      const [from, to] = isToArc ? [onEdge, onArc] : [onArc, onEdge]
      if (Math.hypot(to[0] - from[0], to[1] - from[1]) < 1e-6) return ''
      // The circle of the corner touches the arc here, so its center lies on the same line.
      const middle = Circle.polar(center, distance, angle)
      const [start, size] = seen(middle, from)
      const [end] = seen(middle, to)
      // A corner turns by 180 degrees or less, and the last bit of a half turn can point back.
      const sweep = end - start
      const turns = Math.floor((sweep - sign * 90) / 360 + 0.5)
      return Circle.arc(middle, size, start, start + (sweep - turns * 360))
    },
    fit(scene, { inner, outer }, radius, half, sine, isInner) {
      const most = Math.min(
        own ?? scene.theme.sizes?.bar?.radius ?? 0,
        (outer - inner) / 2,
      )
      // The circle of a corner lies inside the outer arc, and outside the inner one.
      const room = (radius * sine - half) / (isInner ? 1 - sine : 1 + sine)
      return Math.max(Math.min(most, room), 0)
    },
    own,
  }
}

/** Returns the angle and the distance of a point from a center. */
function seen(
  center: Point,
  place: Point,
): readonly [angle: number, distance: number] {
  const [x, y] = center
  const [left, top] = place
  const [dx, dy] = [left - x, y - top]
  return [(Math.atan2(dy, dx) * 180) / Math.PI, Math.sqrt(dx * dx + dy * dy)]
}

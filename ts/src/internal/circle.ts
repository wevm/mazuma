/**
 * @module Points, arcs, and slices around a center. Angles are degrees, and
 * they grow against the clock from the right.
 */
import type * as Scene from '../Scene.js'
import * as Numbers from './numbers.js'
import type { Point } from './path.js'

/** The part of a circle that a mark fills. */
export type Circle = {
  /**
   * The center as two shares of the plot, such as `[0.5, 1]`. Without it, the
   * part fills the plot.
   */
  readonly center?: readonly [x: number, y: number] | undefined
  /**
   * The last angle, in degrees against the clock from the right.
   * @default `start - 360`
   */
  readonly end?: number | undefined
  /** The hole, as a share of the radius. @default 0 */
  readonly inner?: number | undefined
  /** The rim, as a share of the radius. @default 1 */
  readonly outer?: number | undefined
  /**
   * The first angle, in degrees against the clock from the right.
   * @default 90
   */
  readonly start?: number | undefined
}

/** A part of a ring in pixels. Its angles are degrees. */
export type Slice = {
  /** The center of its circle. */
  readonly center: Point
  /** The last angle. */
  readonly end: number
  /** The distance of its inner edge from the center. */
  readonly inner: number
  /** The distance of its outer edge from the center. */
  readonly outer: number
  /** The first angle. */
  readonly start: number
  /**
   * Writes the outline of a slice with the same gap and the same corners. A
   * motion calls it.
   */
  readonly write?: ((slice: Slice) => string) | undefined
}

/** A sweep above this angle is a whole ring. */
export const full = 359.99

/** Returns the two ends of a circle. */
export function endsOf(circle: Circle): readonly [start: number, end: number] {
  const { start = 90, end = start - 360 } = circle
  return [start, end]
}

/**
 * Returns the cosine and the sine of an angle, with the same bits in every
 * engine. Engines can disagree about the last bit of a sine, and a pixel can
 * lie between two others. The error of 2^-37 moves a point by less than a
 * millionth of a pixel.
 */
export function turnOf(angle: number): Point {
  const wave = (value: number) => Math.round(value * 2 ** 36) / 2 ** 36
  const at = (angle * Math.PI) / 180
  return [wave(Math.cos(at)), wave(Math.sin(at))]
}

/** Returns the point at an angle and a distance from a center. */
export function polar(point: Point, radius: number, angle: number): Point {
  const [x, y] = point
  const [cosine, sine] = turnOf(angle)
  return [x + radius * cosine, y - radius * sine]
}

/** Returns the point at a distance along the tangent of a circle. */
export function aside(
  center: Point,
  radius: number,
  angle: number,
  distance: number,
): Point {
  const [x, y] = polar(center, radius, angle)
  const [cosine, sine] = turnOf(angle)
  return [x - distance * sine, y - distance * cosine]
}

/** Writes a command of a path with its points. */
export function write(command: string, ...points: readonly Point[]): string {
  return (
    command + points.map((point) => point.map(Numbers.px).join(' ')).join(' ')
  )
}

/** Returns an arc that starts at the current point of a path. */
export function arc(
  center: Point,
  radius: number,
  start: number,
  end: number,
): string {
  const sweep = end - start
  // Two corners can meet, and the last bit then decides about the way between
  // them.
  if (!radius || Math.abs(sweep) < 1e-9) return ''
  // The error of a curve over 60 degrees is 0.003% of the radius. A sum of
  // angles can pass a multiple of 60 by the last bit, and it needs no other
  // curve.
  const count = Math.ceil(Math.abs(sweep) / 60 - 1e-9) || 1
  const step = sweep / count
  const turn = (step * Math.PI) / 180 / 4
  const reach = (((4 / 3) * Math.sin(turn)) / Math.cos(turn)) * radius
  let path = ''
  for (let i = 0; i < count; i++) {
    const from = start + step * i
    const to = i + 1 === count ? end : from + step
    path += write(
      'C',
      aside(center, radius, from, reach),
      aside(center, radius, to, -reach),
      polar(center, radius, to),
    )
  }
  return path
}

/**
 * Returns a circle as a path. A hole turns the other way, so that it stays
 * open.
 */
export function ring(center: Point, radius: number, isHole?: boolean): string {
  return radius
    ? `${write('M', polar(center, radius, 90))}${arc(center, radius, 90, isHole ? 450 : -270)}Z`
    : ''
}

/** Where a corner meets its edge and its arc. */
export type Touch = {
  /** The distance from the center along the edge. */
  readonly along: number
  /** The distance from the center of the chart to the center of the corner. */
  readonly distance: number
  /** The angle from the edge to the point on the arc. */
  readonly turn: number
}

/** Rounds the corners of a slice. The function `Look.corners` makes it. */
export type Corners = {
  /**
   * The radius of the author in pixels. Without it, the corners follow the
   * theme.
   */
  readonly own?: number | undefined
  /**
   * Returns the curve of a corner. `way` is 1 or -1, from the edge into the
   * slice. `sign` is the way around the slice, and every corner turns to the
   * same side.
   */
  readonly bend: (
    center: Point,
    radius: number,
    touch: Touch,
    edge: number,
    way: number,
    half: number,
    isToArc: boolean,
    sign: number,
  ) => string
  /** Returns the radius that fits beside an arc. */
  readonly fit: (
    scene: Scene.Scene,
    slice: Slice,
    radius: number,
    half: number,
    sine: number,
    isInner: boolean,
  ) => number
}

/**
 * Returns the outline of a slice. `gap` is the space to the next slice in
 * pixels. Both edges move by half of it, so the space has one width near the
 * center and at the rim.
 */
export function outline(
  scene: Scene.Scene,
  slice: Slice,
  gap = 0,
  corners?: Corners,
): string {
  const { center, end, inner, outer, start } = slice
  Object.assign(slice, {
    write: (own: Slice) => outline(scene, own, gap, corners),
  })
  const sweep = Math.abs(end - start)
  if (outer <= 0 || !sweep) return ''
  if (sweep >= full) return ring(center, outer) + ring(center, inner, true)
  const wave = Math.sin((sweep * Math.PI) / 360)
  const sine = sweep >= 180 ? 1 : wave
  // A thin slice keeps half of its width, so that a small value never
  // disappears.
  const half = Math.min(gap, outer * sine) / 2
  const sign = end > start ? 1 : -1

  /** Returns one side, from an edge along an arc to the other edge. */
  const side = (radius: number, from: number, to: number, isInner: boolean) => {
    const size = corners?.fit(scene, slice, radius, half, sine, isInner) ?? 0
    const distance = isInner ? radius + size : radius - size
    const across = Math.min(half + size, distance)
    const along = Math.sqrt(distance * distance - across * across)
    const turn =
      distance > 0 ? (Math.asin(across / distance) * 180) / Math.PI : 0
    const way = isInner ? -sign : sign
    const bend = (edge: number, way: number, isToArc: boolean) =>
      corners?.bend(
        center,
        radius,
        { along, distance, turn },
        edge,
        way,
        half,
        isToArc,
        sign,
      ) ?? ''
    return [
      write(isInner ? 'L' : 'M', aside(center, along, from, half * way)),
      bend(from, way, true),
      arc(center, radius, from + turn * way, to - turn * way),
      bend(to, -way, false),
    ].join('')
  }

  const rim = side(outer, start, end, false)
  if (inner > 0 && half < inner * sine)
    return `${rim}${side(inner, end, start, true)}Z`
  // Both edges meet where each of them is half of the gap away.
  const far = half && Math.min(half / Math.max(wave, 1e-3), gap * 2)
  return `${rim}${write('L', polar(center, far, (start + end) / 2))}Z`
}

/** Returns the height of a part of a circle, as a share of its width. */
export function flatness(circle: Circle): number {
  const [left, right, low, high] = boundsOf(circle)
  return Math.min((high - low) / (right - left), 1)
}

/**
 * Returns how far the middle of a part of a circle lies above its center, as a
 * share.
 */
export function riseOf(circle: Circle): number {
  const [, , low, high] = boundsOf(circle)
  return (low + high) / 2
}

/**
 * Returns the center of a circle, and the radius that its shares count from.
 */
export function fit(circle: Circle, box: Scene.Rect): readonly [Point, number] {
  const [x, y, width, height] = box
  if (circle.center) {
    const [across, down] = circle.center
    return [
      [x + width * across, y + height * down],
      Math.min(width, height) / 2,
    ]
  }
  const [left, right, low, high] = boundsOf(circle)
  const wide = Math.max(right - left, 1e-3)
  const tall = Math.max(high - low, 1e-3)
  const reach = Math.min(width / wide, height / tall)
  return [
    [
      x + (width - wide * reach) / 2 - left * reach,
      y + (height - tall * reach) / 2 + high * reach,
    ],
    reach,
  ]
}

/** Returns the point in the middle of a slice. */
export function heartOf(slice: Slice): Point {
  const { center, end, inner, outer, start } = slice
  return polar(center, (inner + outer) / 2, (start + end) / 2)
}

/** Returns the angle in the middle of a slice. */
export function middleOf(slice: Slice): number {
  const { end, start } = slice
  return (start + end) / 2
}

/**
 * Returns whether a box fits in the middle of a slice after a turn: every
 * corner, and the middle of each side, lie inside it. `turn` is degrees,
 * clockwise.
 */
export function holds(
  slice: Slice,
  width: number,
  height: number,
  turn = 0,
): boolean {
  const {
    center: [left, top],
    end,
    inner,
    outer,
    start,
  } = slice
  const [x, y] = heartOf(slice)
  const sweep = Math.abs(end - start)
  const lean = (turn * Math.PI) / 180
  const sides = [-0.5, 0, 0.5]
  return sides.every((across) =>
    sides.every((down) => {
      const [dx, dy] = [(width + 4) * across, height * down]
      const right = x + dx * Math.cos(lean) - dy * Math.sin(lean) - left
      const rise = top - (y + dx * Math.sin(lean) + dy * Math.cos(lean))
      const far = Math.sqrt(right * right + rise * rise)
      const away = (Math.atan2(rise, right) * 180) / Math.PI - middleOf(slice)
      // The smallest angle between two directions.
      const angle = Math.abs(away - Math.round(away / 360) * 360)
      return (
        far >= inner + 1 &&
        far <= outer - 1 &&
        (sweep >= full || angle <= sweep / 2)
      )
    }),
  )
}

/**
 * Returns a turn between -90 and 90 degrees, so that letters never stand on
 * their heads.
 */
export function upright(turn: number): number {
  return turn - Math.sign(turn) * Math.round(Math.abs(turn) / 180) * 180
}

/**
 * Returns the sides of a part of the unit circle with its center: left, right,
 * low, and high.
 */
function boundsOf(circle: Circle): readonly [number, number, number, number] {
  const angles = [...endsOf(circle)]
  const [least, most] = [Math.min(...angles), Math.max(...angles)]
  // The circle is widest and highest at each quarter that the part covers.
  for (let angle = Math.ceil(least / 90) * 90; angle < most; angle += 90)
    angles.push(angle)
  const points = angles.map((angle) => polar([0, 0], 1, angle))
  const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => -y)]
  return [
    Math.min(0, ...xs),
    Math.max(0, ...xs),
    Math.min(0, ...ys),
    Math.max(0, ...ys),
  ]
}

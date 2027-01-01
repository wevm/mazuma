/**
 * @module The shapes of dots. Each one has the area of a circle with the same
 * diameter.
 */
import type * as Scene from './Scene.js'
import { outline } from './internal/outline.js'
import type { Point } from './internal/path.js'

/** Returns the outline of a point around a place. */
export type Marker = (
  x: number,
  y: number,
  diameter: number,
  style: Scene.Attributes,
) => Scene.Shape

/**
 * Draws a circle. A dot has it without a choice.
 *
 * @example
 * ```ts
 * import { Axes, Chart, Dot, Marker, Scale } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   axes: Axes.create({ x: { scale: Scale.linear } }),
 *   data: [
 *     { price: 45, weight: 84 },
 *     { price: 48, weight: 57 },
 *     { price: 78, weight: 94 },
 *   ],
 *   marks: [Dot.create({ symbol: Marker.circle, x: 'weight', y: 'price' })],
 * })
 * ```
 *
 * @param cx - The place of the middle from the left, in pixels.
 * @param cy - The place of the middle from the top, in pixels.
 * @param diameter - The diameter of a circle with the same area, in pixels.
 * @param style - The attributes of the shape, such as its `fill`.
 * @returns The shape of the point.
 */
export function circle(
  cx: number,
  cy: number,
  diameter: number,
  style: Scene.Attributes,
): Scene.Shape {
  return ['circle', { cx, cy, r: diameter / 2, ...style }]
}

/**
 * Draws a square.
 *
 * @example
 * ```ts
 * import { Axes, Chart, Dot, Marker, Scale } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   axes: Axes.create({ x: { scale: Scale.linear } }),
 *   data: [
 *     { price: 45, weight: 84 },
 *     { price: 48, weight: 57 },
 *     { price: 78, weight: 94 },
 *   ],
 *   marks: [Dot.create({ symbol: Marker.square, x: 'weight', y: 'price' })],
 * })
 * ```
 */
export const square: Marker = /*#__PURE__*/ outline((area) => {
  const r = Math.sqrt(area) / 2
  return [
    [-r, -r],
    [r, -r],
    [r, r],
    [-r, r],
  ]
})

/**
 * Draws a rhombus that is taller than wide.
 *
 * @example
 * ```ts
 * import { Axes, Chart, Dot, Marker, Scale } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   axes: Axes.create({ x: { scale: Scale.linear } }),
 *   data: [
 *     { price: 45, weight: 84 },
 *     { price: 48, weight: 57 },
 *     { price: 78, weight: 94 },
 *   ],
 *   marks: [Dot.create({ symbol: Marker.diamond, x: 'weight', y: 'price' })],
 * })
 * ```
 */
export const diamond: Marker = /*#__PURE__*/ outline((area) => {
  const tangent = Math.sqrt(1 / 3)
  const y = Math.sqrt(area / (tangent * 2))
  return [
    [0, -y],
    [y * tangent, 0],
    [0, y],
    [-y * tangent, 0],
  ]
})

/**
 * Draws a triangle that points up.
 *
 * @example
 * ```ts
 * import { Axes, Chart, Dot, Marker, Scale } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   axes: Axes.create({ x: { scale: Scale.linear } }),
 *   data: [
 *     { price: 45, weight: 84 },
 *     { price: 48, weight: 57 },
 *     { price: 78, weight: 94 },
 *   ],
 *   marks: [Dot.create({ symbol: Marker.triangle, x: 'weight', y: 'price' })],
 * })
 * ```
 */
export const triangle: Marker = /*#__PURE__*/ outline((area) => {
  const root = Math.sqrt(3)
  const y = -Math.sqrt(area / (root * 3))
  return [
    [0, y * 2],
    [-root * y, -y],
    [root * y, -y],
  ]
})

/**
 * Draws two bars that cross.
 *
 * @example
 * ```ts
 * import { Axes, Chart, Dot, Marker, Scale } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   axes: Axes.create({ x: { scale: Scale.linear } }),
 *   data: [
 *     { price: 45, weight: 84 },
 *     { price: 48, weight: 57 },
 *     { price: 78, weight: 94 },
 *   ],
 *   marks: [Dot.create({ symbol: Marker.plus, x: 'weight', y: 'price' })],
 * })
 * ```
 */
export const plus: Marker = /*#__PURE__*/ outline((area) => {
  const r = Math.sqrt(area / 5) / 2
  const far = 3 * r
  return [
    [-far, -r],
    [-r, -r],
    [-r, -far],
    [r, -far],
    [r, -r],
    [far, -r],
    [far, r],
    [r, r],
    [r, far],
    [-r, far],
    [-r, r],
    [-far, r],
  ]
})

/**
 * Draws a star with five points.
 *
 * @example
 * ```ts
 * import { Axes, Chart, Dot, Marker, Scale } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   axes: Axes.create({ x: { scale: Scale.linear } }),
 *   data: [
 *     { price: 45, weight: 84 },
 *     { price: 48, weight: 57 },
 *     { price: 78, weight: 94 },
 *   ],
 *   marks: [Dot.create({ symbol: Marker.star, x: 'weight', y: 'price' })],
 * })
 * ```
 */
export const star: Marker = /*#__PURE__*/ outline((area) => {
  // The area of a star with a radius of one, and the ratio of its two radii.
  const r = Math.sqrt(area * 0.8908130915292852)
  const ratio = Math.sin(Math.PI / 10) / Math.sin((7 * Math.PI) / 10)
  return Array.from({ length: 10 }, (_, i): Point => {
    const angle = (Math.PI / 5) * i
    const radius = i % 2 ? r * ratio : r
    return [radius * Math.sin(angle), -radius * Math.cos(angle)]
  })
})

/**
 * Draws three arms, as in the letter Y.
 *
 * @example
 * ```ts
 * import { Axes, Chart, Dot, Marker, Scale } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   axes: Axes.create({ x: { scale: Scale.linear } }),
 *   data: [
 *     { price: 45, weight: 84 },
 *     { price: 48, weight: 57 },
 *     { price: 78, weight: 94 },
 *   ],
 *   marks: [Dot.create({ symbol: Marker.wye, x: 'weight', y: 'price' })],
 * })
 * ```
 */
export const wye: Marker = /*#__PURE__*/ outline((area) => {
  const k = 1 / Math.sqrt(12)
  const r = Math.sqrt(area / ((k / 2 + 1) * 3))
  const [x, y] = [r / 2, r * k]
  const arm: readonly Point[] = [
    [x, y + r],
    [-x, y + r],
    [-x, y],
  ]
  const arms = [0, 1, 2].flatMap((turn) => {
    const angle = ((2 * Math.PI) / 3) * turn
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
    return arm.map(([x, y]): Point => [x * cos - y * sin, x * sin + y * cos])
  })
  return [[x, y], ...arms]
})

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

export function circle(
  cx: number,
  cy: number,
  diameter: number,
  style: Scene.Attributes,
): Scene.Shape {
  return ['circle', { cx, cy, r: diameter / 2, ...style }]
}

export const square: Marker = /*#__PURE__*/ outline((area) => {
  const r = Math.sqrt(area) / 2
  return [
    [-r, -r],
    [r, -r],
    [r, r],
    [-r, r],
  ]
})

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

export const triangle: Marker = /*#__PURE__*/ outline((area) => {
  const root = Math.sqrt(3)
  const y = -Math.sqrt(area / (root * 3))
  return [
    [0, y * 2],
    [-root * y, -y],
    [root * y, -y],
  ]
})

/** Two bars that cross. */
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

/** A star with five points. */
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

/** Three arms, as in the letter Y. */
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

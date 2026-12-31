/** @module The outlines of points. Each one has the area of a circle with the same diameter. */
import { type Point, straight } from '../curve.js'
import type { Attributes, Shape, Symbol } from './types.js'

/** Returns a symbol from the corners of its outline. They depend on the area. */
export function outline(corners: (area: number) => readonly Point[]): Symbol {
  return (x, y, diameter, style) => {
    const points = corners((Math.PI * diameter * diameter) / 4)
    const d = `${straight(points.map(([dx, dy]) => [x + dx, y + dy]))}Z`
    return ['path', { d, ...style }]
  }
}

export function circle(
  cx: number,
  cy: number,
  diameter: number,
  style: Attributes,
): Shape {
  return ['circle', { cx, cy, r: diameter / 2, ...style }]
}

export const square: Symbol = /*#__PURE__*/ outline((area) => {
  const r = Math.sqrt(area) / 2
  return [
    [-r, -r],
    [r, -r],
    [r, r],
    [-r, r],
  ]
})

export const diamond: Symbol = /*#__PURE__*/ outline((area) => {
  const tangent = Math.sqrt(1 / 3)
  const y = Math.sqrt(area / (tangent * 2))
  return [
    [0, -y],
    [y * tangent, 0],
    [0, y],
    [-y * tangent, 0],
  ]
})

export const triangle: Symbol = /*#__PURE__*/ outline((area) => {
  const root = Math.sqrt(3)
  const y = -Math.sqrt(area / (root * 3))
  return [
    [0, y * 2],
    [-root * y, -y],
    [root * y, -y],
  ]
})

/** Lines keep different symbols, because color alone is not enough. */
export function symbolOf(series: number): Symbol {
  return [circle, square, diamond, triangle][series % 4]!
}

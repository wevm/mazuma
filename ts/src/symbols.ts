/** @module The rare shapes of dots. Each one has the area of a circle with the same diameter. */
import type { Point } from './curve.js'
import { outline } from './internal/symbol.js'
import type { Symbol } from './internal/types.js'

export { circle, diamond, square, triangle } from './internal/symbol.js'

/** Two bars that cross. */
export const plus: Symbol = /* @__PURE__ */ outline((area) => {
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
export const star: Symbol = /* @__PURE__ */ outline((area) => {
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
export const wye: Symbol = /* @__PURE__ */ outline((area) => {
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

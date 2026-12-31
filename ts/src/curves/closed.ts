/** @module Straight lines that return to their start. */
import { type Curve, type Point, straight } from '../curve.js'

/** Joins the points with straight lines, and the last one with the first one. */
export const straightClosed: Curve = /* @__PURE__ */ Object.assign(
  (points: readonly Point[], isUpright: boolean) =>
    `${straight(points, isUpright)}Z`,
  { isWhole: true },
)

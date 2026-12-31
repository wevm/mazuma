/** @module Straight lines that return to their start. */
import { type Curve, straight } from '../curve.js'

/** Joins the points with straight lines, and the last one with the first one. */
export const straightClosed: Curve = (points, isUpright) => `${straight(points, isUpright)}Z`

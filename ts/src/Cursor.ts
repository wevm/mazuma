/** @module The signs at the active position of a panel. */
import type * as Axis from './Axis.js'
import type * as Scene from './Scene.js'
import { sizeOf } from './internal/sizes.js'
import * as Track from './internal/track.js'

/**
 * Draws a sign at the active position. The function `Panel.create` calls it in
 * each frame of its way.
 */
export type Cursor = (at: Cursor.At) => Scene.Shape

export declare namespace Cursor {
  type At = {
    /** The axis with the positions. */
    readonly base: Axis.Track | undefined
    /** The ends of an upright line. A panel above the plot moves them. */
    readonly ends: readonly [top: number, low: number]
    /** The drawn chart. */
    readonly scene: Scene.Scene
    /** The pixel of the values from left to right. */
    readonly x: number
    /** The pixel of the values from top to bottom. */
    readonly y: number
  }
}

/**
 * Fills the space of the position. It is the usual sign of bars with lines.
 *
 * @example
 * ```ts
 * import { Chart, Cursor, Line, Panel } from '@wevm/sanguine'
 *
 * Chart.mount(document.body, {
 *   data: [
 *     { day: 'Mon', visits: 1204 },
 *     { day: 'Tue', visits: 1377 },
 *   ],
 *   marks: [Line.create({ x: 'day', y: 'visits' })],
 *   parts: [Panel.create({ cursor: Cursor.band })],
 * })
 * ```
 *
 * @param at - The axis with the positions, and the place of the values.
 * @returns A rectangle as high as the plot.
 */
export function band(at: Cursor.At): Scene.Shape {
  const { base, scene, x, y } = at
  const band = base ? Track.bandOf(base) : 0
  const {
    isLevel,
    plot: [left, top, width, height],
  } = scene
  const { highlight: fill } = sizeOf(scene, 'tooltip')
  return [
    'rect',
    isLevel
      ? { x: left, y: y - band / 2, width, height: band, fill }
      : { x: x - band / 2, y: top, width: band, height, fill },
  ]
}

/**
 * Draws a line through the plot. It is the usual sign of lines.
 *
 * @example
 * ```ts
 * import { Bar, Chart, Cursor, Panel } from '@wevm/sanguine'
 *
 * Chart.mount(document.body, {
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [Bar.create({ x: 'month', y: 'revenue' })],
 *   parts: [Panel.create({ cursor: Cursor.line })],
 * })
 * ```
 */
export const line: Cursor = /*#__PURE__*/ lineOf(false)

/**
 * Draws a line in both directions, to read a value on both axes.
 *
 * @example
 * ```ts
 * import { Axes, Chart, Cursor, Dot, Mode, Panel, Scale } from '@wevm/sanguine'
 *
 * Chart.mount(document.body, {
 *   axes: Axes.create({ x: { scale: Scale.linear } }),
 *   data: [
 *     { price: 45, weight: 84 },
 *     { price: 78, weight: 94 },
 *   ],
 *   marks: [Dot.create({ x: 'weight', y: 'price' })],
 *   parts: [Panel.create({ cursor: Cursor.cross, mode: Mode.single })],
 * })
 * ```
 */
export const cross: Cursor = /*#__PURE__*/ lineOf(true)

/** Draws a line through the plot, or in both directions. */
function lineOf(isCross: boolean): Cursor {
  return ({ ends: [top, low], scene, x, y }) => {
    const {
      isLevel,
      plot: [left, , across],
      theme,
    } = scene
    const d =
      (isLevel && !isCross ? '' : `M${x} ${top}V${low}`) +
      (isLevel || isCross ? `M${left} ${y}h${across}` : '')
    return [
      'path',
      {
        d,
        'stroke-width': sizeOf(scene, 'hover').line,
        stroke: theme.baseline,
      },
    ]
  }
}

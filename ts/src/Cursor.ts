/** @module The signs at the active position of a panel. */
import type * as Axis from './Axis.js'
import type * as Scene from './Scene.js'
import { sizeOf } from './internal/sizes.js'
import * as Track from './internal/track.js'

/**
 * Draws a sign. The function `Panel.create` calls it in each frame of its way.
 */
export type Cursor = (at: Cursor.At) => Scene.Shape

export declare namespace Cursor {
  type At = {
    /** The axis with the positions. */
    readonly base: Axis.Track | undefined
    /** The ends of an upright line. A panel above the plot moves them. */
    readonly ends: readonly [top: number, low: number]
    readonly scene: Scene.Scene
    /** The place of the values. */
    readonly x: number
    readonly y: number
  }
}

/** Fills the space of the position. It is the usual sign of bars with lines. */
export function band(at: Cursor.At): Scene.Shape {
  const { base, scene, x, y } = at
  const band = Track.bandOf(base!)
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

/** Draws a line through the plot. It is the usual sign of lines. */
export const line: Cursor = /*#__PURE__*/ lineOf(false)

/** Draws a line in both directions. */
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

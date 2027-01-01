/** @module Dots, as in a scatter chart. */
import type * as Chart from './Chart.js'
import type * as Mark from './Mark.js'
import * as Marker from './Marker.js'
import type * as Scale from './Scale.js'
import * as Items from './internal/items.js'
import { entriesOf, holds, isMeasure } from './internal/scene.js'
import type { Channel } from './internal/spots.js'
import * as Track from './internal/track.js'

/**
 * Draws a dot for each row. A later dot lies above the ones before it, and it
 * answers a pointer where they overlap.
 *
 * @example
 * ```ts
 * import { Axes, Chart, Dot, Scale } from '@wevm/sanguine'
 *
 * const axes = Axes.create({ x: { scale: Scale.linear } })
 * const data = [
 *   { price: 45, votes: 78, weight: 84 },
 *   { price: 48, votes: 145, weight: 57 },
 *   { price: 78, votes: 142, weight: 94 },
 * ]
 * const marks = [
 *   Dot.create({ size: Scale.size('votes'), x: 'weight', y: 'price' }),
 * ]
 *
 * Chart.toSvg({ axes, data, marks })
 * // '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="384" …'
 * ```
 *
 * @param options - The fields of the places, and the form of the dots.
 * @returns A mark for `marks` of a chart.
 */
export function create(options: create.Options): Mark.Mark {
  return (scene) => {
    const { look = scene.look, size, symbol = Marker.circle } = options
    scene.kind ??= 'Dot chart'
    const { across, base, down, items, paint, writeLabels } = Items.read(
      scene,
      options,
      symbol,
    )
    const sizeOf = typeof size === 'function' ? size(items) : () => size
    return () => {
      const { shapes, theme } = scene
      // Names and dates follow each other. Dots between numbers answer in two
      // directions.
      if (!base.scale.isBand && !base.scale.unit && isMeasure(scene, base))
        scene.find ??= find
      for (const item of items) {
        const x = Track.px(across, item.spot.x[0])
        const y = Track.px(down, item.spot.y[0])
        if (!holds(scene, [x, y])) continue
        const diameter = sizeOf(item) ?? theme.sizes?.dot?.size ?? 8
        const fill = paint(item, theme.label)
        // An edge in the color of the card separates dots that touch.
        const edge =
          diameter < 5 ? {} : { 'stroke-width': 1, stroke: theme.background }
        const style = look?.dot(scene, fill, diameter) ?? { ...edge, fill }
        item.box = [x - diameter / 2, y - diameter / 2, diameter, diameter]
        const shape = symbol(x, y, diameter, style)
        shape[4] = [item]
        item.shape = shapes.push(shape)
      }
      writeLabels?.()
    }
  }
}

export declare namespace create {
  type Options = Omit<Items.Options, 'x' | 'y'> & {
    /** The diameter in pixels, or `Scale.size('votes')`. @default 8 */
    readonly size?: Scale.Size | number | undefined
    /**
     * The shape, such as `Marker.diamond` or `Marker.star`.
     * @default Marker.circle
     */
    readonly symbol?: Marker.Marker | undefined
    /** The field of the axis from left to right, or a list of fields. */
    readonly x: Channel | readonly string[]
    /** The field of the other axis, or a list of fields. */
    readonly y: Channel | readonly string[]
  }
}

/** Returns the position of the dot below a pointer, or of the nearest one. */
function find(
  stage: Pick<Chart.Stage, 'positions' | 'scene'>,
  x: number,
  y: number,
): number {
  const { positions, scene } = stage
  let [place, least] = [0, Infinity]
  for (const { at, box, kind } of entriesOf(scene)) {
    if (kind !== 'dot' || !box) continue
    const [left, top, size] = box
    const far = Math.hypot(left + size / 2 - x, top + size / 2 - y)
    // The last dot below the pointer lies on top, and a reader sees it there.
    const distance = far <= size / 2 ? 0 : far
    if (distance <= least) [place, least] = [at, distance]
  }
  return positions.indexOf(place)
}

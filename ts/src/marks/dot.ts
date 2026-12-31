/** @module Dots, as in a scatter chart. */
import type { Mark } from '../chart.js'
import * as Items from '../internal/items.js'
import { entriesOf, holds, isMeasure } from '../internal/scene.js'
import type { Channel } from '../internal/spots.js'
import { circle } from '../internal/symbol.js'
import * as Track from '../internal/track.js'
import type { Scene, SizeScale, Symbol } from '../internal/types.js'

/**
 * Draws a dot for each row. A later dot lies above the ones before it, and it answers a pointer
 * where they overlap.
 */
export function dot(options: dot.Options): Mark {
  return (scene) => {
    const { look = scene.look, size, symbol = circle } = options
    scene.kind ??= 'Dot chart'
    const { across, base, down, items, paint, writeLabels } = Items.read(
      scene,
      options,
      symbol,
    )
    const sizeOf = typeof size === 'function' ? size(items) : () => size
    return () => {
      const { shapes, theme } = scene
      // Names and dates follow each other. Dots between numbers answer in two directions.
      if (!base.scale.isBand && !base.scale.unit && isMeasure(scene, base))
        scene.find ??= find
      for (const item of items) {
        const [x, y] = [
          Track.px(across, item.spot.x[0]),
          Track.px(down, item.spot.y[0]),
        ]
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

export declare namespace dot {
  type Options = Omit<Items.Options, 'x' | 'y'> & {
    /** The diameter in pixels, or `sizeScale('votes')`. @default 8 */
    readonly size?: SizeScale | number | undefined
    /** The shape, such as `diamond` or `star`. @default circle */
    readonly symbol?: Symbol | undefined
    readonly x: Channel | readonly string[]
    readonly y: Channel | readonly string[]
  }
}

/** Returns the position of the dot below a pointer, or of the nearest one. */
const find: NonNullable<Scene['find']> = ({ positions, scene }, x, y) => {
  let [place, least] = [0, Infinity]
  for (const { at, box, kind } of entriesOf(scene)) {
    if (kind !== 'dot') continue
    const [left, top, size] = box!
    const far = Math.hypot(left + size / 2 - x, top + size / 2 - y)
    // The last dot below the pointer lies on top, and a reader sees it there.
    const distance = far <= size / 2 ? 0 : far
    if (distance <= least) [place, least] = [at, distance]
  }
  return positions.indexOf(place)
}

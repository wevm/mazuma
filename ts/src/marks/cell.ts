/** @module Cells, as in a heatmap, and areas between two places. */
import type { Mark } from '../chart.js'
import * as Items from '../internal/items.js'
import { inkOf } from '../internal/ink.js'
import { fade, inset } from '../internal/paint.js'
import { isMeasure } from '../internal/scene.js'
import * as Spots from '../internal/spots.js'
import * as Track from '../internal/track.js'
import type {
  Attributes,
  Look,
  Paint,
  Rect,
  Scene,
  Shape,
} from '../internal/types.js'

/**
 * Draws a cell for each row. `x` and `y` name its place, and `x1` with `x2` are its two ends.
 * Without a place on one axis, the cell reaches from edge to edge.
 */
export function cell(options: cell.Options): Mark {
  return (scene) => {
    const { look = scene.look } = options
    scene.kind ??= 'Cell chart'
    const { across, down, isFixed, items, paint, writeLabels } = Items.read(
      scene,
      options,
    )
    const sides = [
      { isRange: options.x === undefined, track: across, way: 'x' },
      { isRange: options.y === undefined, track: down, way: 'y' },
    ] as const
    for (const { isRange, track, way } of isFixed ? [] : sides) {
      const { isBand } = track.scale
      // Cells need no space for the width of a line. A pad of exactly 0 also asks for the space of
      // a bar around each position, and a range has none.
      if (isBand || !isRange) track.pad = 0
      else if (track.pad !== 0) track.pad = Number.MIN_VALUE
      if (!isBand && !isRange)
        track.cells = [
          ...(track.cells ?? []),
          ...items.map(({ spot }) => spot[way][0]),
        ]
    }
    return () => {
      const {
        theme: { quiet, sizes },
      } = scene
      const halves = sides.map(({ isRange, track }) =>
        isRange || track.scale.isBand || isMeasure(scene, track)
          ? 0
          : Track.bandOf(track) / 2,
      )
      // A small gap separates the cells of a grid. A range keeps its exact ends.
      const gapOf = (side: number, length: number) =>
        sides[side]!.isRange ? 0 : Math.min(sizes?.cell?.gap ?? 2, length * 0.2)
      for (const item of items) {
        const place = {
          x: fill(across, item.spot.x),
          y: fill(down, item.spot.y),
        }
        const found = Spots.boxOf(scene, place, across, down, halves)
        if (!found) continue
        const [x, y, width, height] = found
        const [wide, high] = [gapOf(0, width), gapOf(1, height)]
        item.box = [x + wide / 2, y + high / 2, width - wide, height - high]
        const { series, share } = item
        const color = paint(item, fade(quiet, 0.14))
        // Words on a pale cell have a line around them, as on the card.
        if (writeLabels && series >= 0)
          item.ink = inkOf(
            scene,
            series,
            share === undefined ? undefined : color,
          )
        const shape = draw(scene, item, item.box, color, look)
        shape[4] = [item]
        item.shape = scene.shapes.push(shape)
      }
      writeLabels?.()
    }
  }
}

export declare namespace cell {
  type Options = Items.Options
}

/** Returns the two ends of a cell. On an axis with names, it fills the space of its names. */
function fill(track: Track.Track, pair: Spots.Pair): Spots.Pair {
  const {
    scale: { isBand },
  } = track
  const [from, to] = pair
  const half = isBand ? 0.5 : 0
  return [Math.min(from, to) - half, Math.max(from, to) + half]
}

function draw(
  scene: Scene,
  item: Items.Item,
  box: Rect,
  color: Paint,
  look: Look | undefined,
): Shape {
  const { series, share } = item
  // Only an author adds a line around a cell. An item without a series has none.
  const pen =
    series >= 0 && look?.isOutlined ? look.edge(scene, series) : undefined
  let fill: Attributes[string] = color
  // A point without a size has the color of the mark, and no line.
  if (look && series < 0) ({ fill } = look.symbol(scene, color, 0))
  else if (look && share !== undefined) ({ fill } = look.dot(scene, color, 0))
  else if (look) fill = look.body(scene, series)
  const [x, y, width, height] = inset(
    box,
    pen?.['stroke-width'] as number | undefined,
  )
  const rx = Math.min(
    scene.theme.sizes?.bar?.radius ?? 0,
    box[2] / 2,
    box[3] / 2,
  )
  return ['rect', { x, y, width, height, rx, ...pen, fill }]
}

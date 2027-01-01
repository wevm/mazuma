/** @module Cells, as in a heatmap, and areas between two places. */
import type * as Axis from './Axis.js'
import type * as Look from './Look.js'
import type * as Mark from './Mark.js'
import type * as Scene from './Scene.js'
import type * as Theme from './Theme.js'
import { inkOf } from './internal/ink.js'
import * as Items from './internal/items.js'
import { fade, inset } from './internal/paint.js'
import { isMeasure } from './internal/scene.js'
import * as Spots from './internal/spots.js'
import * as Track from './internal/track.js'

/**
 * Draws a cell for each row. `x` and `y` name its place, and `x1` with `x2` are
 * its two ends. Without a place on one axis, the cell reaches from edge to
 * edge.
 *
 * @example
 * ```ts
 * import { Cell, Chart, Scale } from '@wevm/sanguine'
 *
 * const data = [
 *   { calls: 12, day: 'Mon', hour: '9 AM' },
 *   { calls: 31, day: 'Mon', hour: '10 AM' },
 *   { calls: 18, day: 'Tue', hour: '9 AM' },
 *   { calls: 42, day: 'Tue', hour: '10 AM' },
 * ]
 * const marks = [
 *   Cell.create({ fill: Scale.color('calls'), x: 'hour', y: 'day' }),
 * ]
 *
 * Chart.toSvg({ data, marks })
 * // '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="384" …'
 * ```
 *
 * @param options - The fields of the places, and how the cells look.
 * @returns A mark for `marks` of a chart.
 */
export function create(options: create.Options): Mark.Mark {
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
      // Cells need no space for the width of a line. A pad of exactly 0 also
      // asks for the space of a bar around each position, and a range has none.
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
      // A small gap separates the cells of a grid. A range keeps its exact
      // ends.
      const gapOf = ({ isRange }: (typeof sides)[number], length: number) =>
        isRange ? 0 : Math.min(sizes?.cell?.gap ?? 2, length * 0.2)
      for (const item of items) {
        const place = {
          x: fill(across, item.spot.x),
          y: fill(down, item.spot.y),
        }
        const found = Spots.boxOf(scene, place, across, down, halves)
        if (!found) continue
        const [x, y, width, height] = found
        const [wide, high] = [gapOf(sides[0], width), gapOf(sides[1], height)]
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

export declare namespace create {
  type Options = Items.Options
}

/**
 * Returns the two ends of a cell. On an axis with names, it fills the space of
 * its names.
 */
function fill(track: Axis.Track, pair: Scene.Pair): Scene.Pair {
  const {
    scale: { isBand },
  } = track
  const [from, to] = pair
  const half = isBand ? 0.5 : 0
  return [Math.min(from, to) - half, Math.max(from, to) + half]
}

/** Returns the rectangle of a cell. */
function draw(
  scene: Scene.Scene,
  item: Items.Item,
  box: Scene.Rect,
  color: Theme.Paint,
  look: Look.Look | undefined,
): Scene.Shape {
  const { series } = item
  // Only an author adds a line around a cell. An item without a series has
  // none.
  const pen =
    series >= 0 && look?.isOutlined ? look.edge(scene, series) : undefined
  const fill = look ? bodyOf(scene, item, color, look) : color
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

/** Returns the color of a cell in a look. */
function bodyOf(
  scene: Scene.Scene,
  item: Items.Item,
  color: Theme.Paint,
  look: Look.Look,
): Scene.Attributes[string] {
  const { series, share } = item
  // A point without a size has the color of the mark, and no line.
  if (series < 0) return look.symbol(scene, color, 0)['fill']
  if (share !== undefined) return look.dot(scene, color, 0)['fill']
  return look.body(scene, series)
}

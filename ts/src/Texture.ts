/**
 * @module What fills a shape in place of one color: a gradient or a pattern.
 */
import type * as Scene from './Scene.js'
import type * as Theme from './Theme.js'
import { addServer } from './internal/defs.js'
import { rangeOf } from './internal/ends.js'
import * as Numbers from './internal/numbers.js'
import { veil } from './internal/paint.js'
import * as Track from './internal/track.js'

/**
 * Returns the `fill` of a shape in a color. `opacity` is the one of the mark.
 * `place` holds the points of a line, and a texture that cannot draw a line
 * returns nothing for them. In the legend, it is `sample`.
 */
export type Texture = (
  scene: Scene.Scene,
  paint: Theme.Paint,
  opacity: number,
  place?: 'sample' | readonly (readonly [x: number, y: number])[],
) => string | undefined

/**
 * Fills a mark with several colors.
 *
 * @example
 * ```ts
 * import { Bar, Chart, Look, Texture } from '@wevm/sanguine'
 *
 * // Each bar becomes paler toward its base.
 * const texture = Texture.gradient({ stops: [[0], [1, null, 0.2]] })
 * Chart.toSvg({
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [
 *     Bar.create({ look: Look.create({ texture }), x: 'month', y: 'revenue' }),
 *   ],
 * })
 * ```
 *
 * @param options - The colors with their places, and the direction between
 * them.
 * @returns A texture for `texture` of a look.
 */
export function gradient(options: gradient.Options): Texture {
  const { angle = 90, axis, space, stops } = options
  return (scene, paint, opacity, place) => {
    const { plot, theme, tracks } = scene
    const colors = stops.map(
      ([at, color, share = 1]): [number, Theme.Paint] => {
        const own = color === 'background' ? theme.background : (color ?? paint)
        return [at, veil(own, share * opacity)]
      },
    )
    let lean = angle
    const track = axis && tracks[axis]
    if (track) {
      const isLevel = axis < 'y'
      const [start, length] = isLevel ? [plot[0], plot[2]] : [plot[1], plot[3]]
      for (const stop of colors) {
        const px = Track.px(track, Numbers.clamp(stop[0], track.lo, track.hi))
        stop[0] = Numbers.clamp((px - start) / length, 0, 1)
      }
      // An upright axis grows up, and shares count down.
      const [[first] = [0]] = colors
      const [last] = colors.at(-1) ?? [0]
      if (first > last) colors.reverse()
      lean = isLevel ? 0 : 90
    }
    // The legend shows the whole gradient, also one that spans the plot.
    const isWide = (axis || space === 'plot') && place !== 'sample'
    const points = typeof place === 'object' ? place : undefined
    const [x, y, width, height] = isWide ? plot : frameOf(points)
    const turn = (lean * Math.PI) / 180
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
    // The longer side of the direction reaches the edge, so 45 degrees end in
    // the corner.
    const reach = Math.max(Math.abs(cos), Math.abs(sin)) * 2
    const [dx, dy] = [(cos / reach) * width, (sin / reach) * height]
    const [middle, center] = [x + width / 2, y + height / 2]
    return addServer(scene, [
      'linearGradient',
      {
        x1: middle - dx,
        y1: center - dy,
        x2: middle + dx,
        y2: center + dy,
        gradientUnits: isWide || points ? 'userSpaceOnUse' : undefined,
      },
      colors.map(([at, color]) => [
        'stop',
        { offset: `${Math.round(at * 1e4) / 1e4}`, 'stop-color': color },
      ]),
    ])
  }
}

export declare namespace gradient {
  /**
   * A place, its color, and its opacity from 0 to 1. A stop without a color has
   * the one of the series, and `background` is the color of the card.
   */
  type Stop = readonly [
    at: number,
    color?: Theme.Paint | 'background' | null | undefined,
    opacity?: number | undefined,
  ]
  type Options = {
    /**
     * Degrees, clockwise from the right. 45 runs from corner to corner.
     * @default 90
     */
    readonly angle?: number | undefined
    /**
     * An axis, such as `y`. The places are then its values, and the angle
     * follows it. Without it, the places are shares from 0 to 1.
     */
    readonly axis?: `${'x' | 'y'}${string}` | undefined
    /** What the places from 0 to 1 count from. @default 'mark' */
    readonly space?: 'mark' | 'plot' | undefined
    /** Two stops or more, in the order of their places. */
    readonly stops: readonly Stop[]
  }
}

/**
 * Repeats a tile over a pale ground.
 *
 * @example
 * ```ts
 * import { Bar, Chart, Look, Texture } from '@wevm/sanguine'
 *
 * const texture = Texture.pattern({ line: 1.5, path: 'M0 4H8' })
 * Chart.toSvg({
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [
 *     Bar.create({ look: Look.create({ texture }), x: 'month', y: 'revenue' }),
 *   ],
 * })
 * ```
 *
 * @param tile - The outline that repeats, such as `Texture.dots`.
 * @returns A texture for `texture` of a look.
 */
export function pattern(tile: pattern.Tile): Texture {
  const { line, path, size = 8 } = tile
  return (scene, paint, opacity, place) => {
    if (typeof place === 'object') return undefined
    const own = veil(paint, opacity)
    const ground = {
      width: size,
      height: size,
      fill: veil(paint, opacity * 0.16),
    }
    const drawn = { 'stroke-width': line, fill: 'none', stroke: own }
    const pen = line === undefined ? { fill: own } : drawn
    return addServer(scene, [
      'pattern',
      { width: size, height: size, patternUnits: 'userSpaceOnUse' },
      [
        ['rect', ground],
        ['path', { d: path, ...pen }],
      ],
    ])
  }
}

export declare namespace pattern {
  type Tile = {
    /**
     * The width of the line along the outline. Without it, the outline is full.
     */
    readonly line?: number | undefined
    /** An outline in the syntax of an SVG path. */
    readonly path: string
    /** The side of the tile in pixels. @default 8 */
    readonly size?: number | undefined
  }
}

/**
 * Fills every second square.
 *
 * @example
 * ```ts
 * import { Bar, Chart, Look, Texture } from '@wevm/sanguine'
 *
 * const texture = Texture.pattern(Texture.checkers)
 * Chart.toSvg({
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [
 *     Bar.create({ look: Look.create({ texture }), x: 'month', y: 'revenue' }),
 *   ],
 * })
 * ```
 */
export const checkers: pattern.Tile = { path: 'M0 0H4V4H0ZM4 4H8V8H4Z' }
/**
 * Draws thin lines in both diagonal directions.
 *
 * @example
 * ```ts
 * import { Bar, Chart, Look, Texture } from '@wevm/sanguine'
 *
 * const texture = Texture.pattern(Texture.cross)
 * Chart.toSvg({
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [
 *     Bar.create({ look: Look.create({ texture }), x: 'month', y: 'revenue' }),
 *   ],
 * })
 * ```
 */
export const cross: pattern.Tile = {
  line: 1,
  path: 'M-1 -1L8 8M-1 8L8 -1',
  size: 7,
}
/**
 * Draws lines that rise to the right.
 *
 * @example
 * ```ts
 * import { Bar, Chart, Look, Texture } from '@wevm/sanguine'
 *
 * const texture = Texture.pattern(Texture.diagonal)
 * Chart.toSvg({
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [
 *     Bar.create({ look: Look.create({ texture }), x: 'month', y: 'revenue' }),
 *   ],
 * })
 * ```
 */
export const diagonal: pattern.Tile = {
  line: 1.5,
  path: 'M-2 2L2 -2M-1 7L7 -1M4 8L8 4',
  size: 6,
}
/**
 * Draws round points.
 *
 * @example
 * ```ts
 * import { Bar, Chart, Look, Texture } from '@wevm/sanguine'
 *
 * const texture = Texture.pattern(Texture.dots)
 * Chart.toSvg({
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [
 *     Bar.create({ look: Look.create({ texture }), x: 'month', y: 'revenue' }),
 *   ],
 * })
 * ```
 */
export const dots: pattern.Tile = {
  path: 'M1.5 3A1.5 1.5 0 0 1 4.5 3A1.5 1.5 0 0 1 1.5 3Z',
  size: 6,
}
/**
 * Draws thin lines that cross, level and upright.
 *
 * @example
 * ```ts
 * import { Bar, Chart, Look, Texture } from '@wevm/sanguine'
 *
 * const texture = Texture.pattern(Texture.grid)
 * Chart.toSvg({
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [
 *     Bar.create({ look: Look.create({ texture }), x: 'month', y: 'revenue' }),
 *   ],
 * })
 * ```
 */
export const grid: pattern.Tile = { line: 1, path: 'M0 3H6M3 0V6', size: 6 }
/**
 * Draws level lines.
 *
 * @example
 * ```ts
 * import { Bar, Chart, Look, Texture } from '@wevm/sanguine'
 *
 * const texture = Texture.pattern(Texture.stripes)
 * Chart.toSvg({
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [
 *     Bar.create({ look: Look.create({ texture }), x: 'month', y: 'revenue' }),
 *   ],
 * })
 * ```
 */
export const stripes: pattern.Tile = { line: 1.5, path: 'M0 2.5H5', size: 5 }
/**
 * Draws lines that swing up and down.
 *
 * @example
 * ```ts
 * import { Bar, Chart, Look, Texture } from '@wevm/sanguine'
 *
 * const texture = Texture.pattern(Texture.waves)
 * Chart.toSvg({
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [
 *     Bar.create({ look: Look.create({ texture }), x: 'month', y: 'revenue' }),
 *   ],
 * })
 * ```
 */
export const waves: pattern.Tile = { line: 1.5, path: 'M0 4Q2 1 4 4T8 4' }

/**
 * Returns the box around the points of a line. A level line has no height of
 * its own. Another shape counts its places as shares of its own box.
 */
function frameOf(
  points?: readonly (readonly [x: number, y: number])[],
): Scene.Rect {
  if (!points) return [0, 0, 1, 1]
  const [left, right] = rangeOf(points.map(([x]) => x))
  const [top, low] = rangeOf(points.map(([, y]) => y))
  return [left, top, right - left, low - top]
}

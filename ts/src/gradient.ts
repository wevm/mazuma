/** @module Colors that change across a mark, across the plot, or along the values of an axis. */
import { addServer } from './internal/defs.js'
import { rangeOf } from './internal/ends.js'
import * as Numbers from './internal/numbers.js'
import { veil } from './internal/paint.js'
import * as Track from './internal/track.js'
import type { Paint, Rect, Texture } from './internal/types.js'

/** Fills a mark with several colors, such as `gradient({ stops: [[0], [1, null, 0.2]] })`. */
export function gradient(options: gradient.Options): Texture {
  const { angle = 90, axis, space, stops } = options
  return (scene, paint, opacity, place) => {
    const { plot, theme, tracks } = scene
    const colors = stops.map(([at, color, share = 1]): [number, Paint] => {
      const own = color === 'background' ? theme.background : (color ?? paint)
      return [at, veil(own, share * opacity)]
    })
    let lean = angle
    if (axis) {
      const isLevel = axis < 'y'
      const [start, length] = isLevel ? [plot[0], plot[2]] : [plot[1], plot[3]]
      const track = tracks[axis]!
      for (const stop of colors) {
        const px = Track.px(track, Numbers.clamp(stop[0], track.lo, track.hi))
        stop[0] = Numbers.clamp((px - start) / length, 0, 1)
      }
      // An upright axis grows up, and shares count down.
      if (colors[0]![0] > colors.at(-1)![0]) colors.reverse()
      lean = isLevel ? 0 : 90
    }
    // The legend shows the whole gradient, also one that spans the plot.
    const isWide = (axis || space === 'plot') && place !== 'sample'
    const points = typeof place === 'object' && place
    const [x, y, width, height] = isWide
      ? plot
      : points
        ? frameOf(points)
        : [0, 0, 1, 1]
    const turn = (lean * Math.PI) / 180
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
    // The longer side of the direction reaches the edge, so 45 degrees end in the corner.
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
   * A place, its color, and its opacity from 0 to 1. A stop without a color has the one of the
   * series, and `background` is the color of the card.
   */
  type Stop = readonly [
    at: number,
    color?: Paint | 'background' | null | undefined,
    opacity?: number | undefined,
  ]
  type Options = {
    /** Degrees, clockwise from the right. 45 runs from corner to corner. @default 90 */
    readonly angle?: number | undefined
    /** An axis, such as `y`. The places are then its values, and the angle follows it. */
    readonly axis?: `${'x' | 'y'}${string}` | undefined
    /** What the places from 0 to 1 count from. @default 'mark' */
    readonly space?: 'mark' | 'plot' | undefined
    /** Two stops or more, in the order of their places. */
    readonly stops: readonly Stop[]
  }
}

/** Returns the box around the points of a line. A level line has no height of its own. */
function frameOf(points: readonly (readonly [x: number, y: number])[]): Rect {
  const [left, right] = rangeOf(points.map(([x]) => x))
  const [top, low] = rangeOf(points.map(([, y]) => y))
  return [left, top, right - left, low - top]
}

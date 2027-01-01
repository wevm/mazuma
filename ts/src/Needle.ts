/** @module A pointer to one value of a gauge. */
import type * as Mark from './Mark.js'
import type * as Theme from './Theme.js'
import * as Circle from './internal/circle.js'
import * as Numbers from './internal/numbers.js'
import * as Round from './internal/round.js'

/** Points from the center of a circle at a value. */
export function create(options: create.Options): Mark.Mark {
  return (scene) => {
    const { heights } = Round.open(scene)
    const mark = heights.length
    heights.push((width) => Math.min(width, 300) * Circle.flatness(options))
    return () => {
      const { disc, plot, theme } = scene
      const {
        domain: [low, high] = [0, disc!.total ?? 0],
        fill,
        outer = 0.8,
        value,
      } = options
      const [center, reach] = Circle.fit(
        options,
        options.center ? plot : Round.areaOf(scene),
      )
      const [start, end] = Circle.endsOf(options)
      const share = Numbers.clamp((value - low) / (high - low), 0, 1)
      const angle = start + (end - start) * share
      const size = Math.min(5, outer * reach)
      // The needle is a drop from its center to its tip. A chart without a
      // scale has none.
      if (!(high > low) || size <= 0) return
      const d = [
        Circle.write('M', Circle.polar(center, size, angle + 90)),
        Circle.arc(center, size, angle + 90, angle + 270),
        Circle.write('L', Circle.polar(center, outer * reach, angle)),
        'Z',
      ].join('')
      const pen = { 'stroke-width': 2, stroke: theme.background }
      const item = { at: center, name: '', row: 0, series: -1, share, value }
      const slice = {
        center,
        end: angle,
        inner: 0,
        outer: outer * reach,
        start: angle,
      }
      Round.show(
        scene,
        mark,
        item,
        ['path', { d, ...pen, fill: fill ?? theme.label }],
        { slice },
      )
    }
  }
}

export declare namespace create {
  type Options = Circle.Circle & {
    /**
     * The values at the two ends. Without it, the scale is the sum of the first
     * pie.
     */
    readonly domain?: readonly [low: number, high: number] | undefined
    readonly fill?: Theme.Paint | undefined
    readonly value: number
  }
}

/** @module Lines around a circle, as in a radar. */
import type * as Format from './Format.js'
import type * as Mark from './Mark.js'
import type * as Lines from './internal/lines.js'
import { markerOf } from './internal/marker.js'
import { loops } from './internal/polarLines.js'

/** Draws one line for each series of a chart with `axes: Axes.polar()`. */
export function create(options: create.Options): Mark.Mark {
  return (scene) => {
    const known = scene.series.length
    const draw = loops(options, false)(scene)
    for (const [i, series] of scene.series.entries())
      if (i >= known) series.symbol ??= markerOf(i)
    return draw
  }
}

export declare namespace create {
  type Options = Omit<Lines.Options, 'curve' | 'label' | 'points'> & {
    /**
     * Writes the values in a panel. Without it, they have the format of their
     * axis.
     */
    readonly format?: Format.Format | undefined
    /**
     * Whether each value has a point. Without it, a line with 24 values or
     * fewer has them.
     */
    readonly points?: boolean | undefined
  }
}

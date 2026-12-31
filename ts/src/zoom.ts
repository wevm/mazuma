/** @module Shows a part of the data, and lets a reader change it. */
import type { Brush } from './brush.js'
import type { Axes } from './chart.js'
import type * as Cut from './internal/cut.js'
import { withFrame } from './internal/cut.js'

/**
 * Shows a part of an axis. It is the value of `axes`, and it takes other axes as its second
 * argument, as in `axes: zoom({ range: ['Feb', 'Apr'] }, level())`. A reader changes the range when
 * the chart has the part `explore`.
 */
export function zoom(options: zoom.Options = {}, axes: Axes = {}): Axes {
  return withFrame(options, axes)
}

export declare namespace zoom {
  type Options = Omit<Cut.Options, 'brush'> & {
    /** Shows the whole level axis below the plot, as in `zoom({ brush })`. */
    readonly brush?: Brush | undefined
  }
}

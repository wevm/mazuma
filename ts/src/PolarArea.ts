/** @module The space inside of lines around a circle. */
import type * as Mark from './Mark.js'
import type * as PolarLine from './PolarLine.js'
import * as Stack from './Stack.js'
import { loops } from './internal/polarLines.js'

/**
 * Fills the inside of each line, or the space between two of them in a stack.
 * Without `axes`, the mark brings the ones of `Axes.polar()`.
 *
 * @example
 * ```ts
 * import { Axes, Chart, PolarArea } from '@wevm/sanguine'
 *
 * const data = [
 *   { score: 82, skill: 'Speed' },
 *   { score: 64, skill: 'Size' },
 *   { score: 91, skill: 'Access' },
 * ]
 * const marks = [PolarArea.create({ x: 'skill', y: 'score' })]
 *
 * Chart.toSvg({ axes: Axes.polar(), data, marks })
 * // '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="380" …'
 * ```
 *
 * @param options - The fields of the two axes, and how the area looks.
 * @returns A mark for `marks` of a chart.
 */
export function create(options: create.Options): Mark.Mark {
  const { line = true, ...rest } = options
  return loops({ ...rest, stack: rest.stack ?? Stack.create() }, true, line)
}

export declare namespace create {
  type Options = PolarLine.create.Options & {
    /** Whether the area has a line at its edge. @default true */
    readonly line?: boolean | undefined
  }
}

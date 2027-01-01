/** @module The space inside of lines around a circle. */
import type * as Mark from './Mark.js'
import type * as PolarLine from './PolarLine.js'
import * as Stack from './Stack.js'
import { loops } from './internal/polarLines.js'

/**
 * Fills the inside of each line, or the space between two of them in a stack.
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

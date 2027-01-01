/** @module Points, and the commands of a path. */
import * as Numbers from './numbers.js'

export type Point = readonly [x: number, y: number]

/** Writes a command with its points. */
export function write(command: string, ...points: readonly Point[]): string {
  return command + points.flat().map(Numbers.px).join(' ')
}

/** Returns the point at a share of the way between two others. */
export function between(from: Point, to: Point, share: number): Point {
  return [
    from[0] + (to[0] - from[0]) * share,
    from[1] + (to[1] - from[1]) * share,
  ]
}

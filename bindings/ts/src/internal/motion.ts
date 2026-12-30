/** @module Moves the visible ranges, and the ends of the axes that fit the visible rows. */
import type { Data } from './data.js'
import type { Ends } from './range.js'

/** The place of an axis, and the ends that fit the visible rows. */
type Fit = NonNullable<Data['zoom']>['goals'][number]

export type Motion = {
  /** The ranges at the end of the way. */
  goal: readonly Ends[]
  /** The ranges on the screen. */
  position: readonly Ends[]
  /** The rate of the springs, in radians for each second. */
  rate: number
  /** The ends of the other axes on the screen. */
  shown: readonly Fit[]
  speed: number[][]
}

/** The distance from the goal at which a motion ends, as a share of the visible range. */
const near = 1e-4
/** The same distance for the ends of another axis. */
const nearFit = 2e-3

/** Puts the ranges at their goal. */
export function rest(motion: Motion, ends: readonly Ends[]): void {
  Object.assign(motion, { goal: ends, position: ends, speed: ends.map(() => [0, 0]) })
}

/** Moves the ranges as critically damped springs. It returns whether they still move. */
export function step(motion: Motion, seconds: number): boolean {
  const { goal, rate, speed } = motion
  const decay = Math.exp(-rate * seconds)
  let moves = false
  motion.position = motion.position.map((ends, i) => {
    const [first, last] = goal[i]!
    // A range of one row has no length.
    const slack = Math.max((last - first) * near, 1e-9)
    return ends.map((at, k) => {
      const end = goal[i]![k]!
      const push = speed[i]![k]! + rate * (at - end)
      const next = end + (at - end + push * seconds) * decay
      speed[i]![k] = (speed[i]![k]! - rate * push * seconds) * decay
      if (Math.abs(next - end) < slack) return end
      moves = true
      return next
    }) as unknown as Ends
  })
  return moves
}

/**
 * Moves the other axes closer to the ends that fit the visible rows. Their goal changes with each
 * frame, so a share of the way replaces a spring. It returns whether they still move.
 */
export function follow(motion: Motion, fits: readonly Fit[], share: number): boolean {
  let moves = false
  const move = (at: number, end: number, size: number) => {
    if (share === 1 || Math.abs(at - end) < size * nearFit) return end
    moves = true
    return at + (end - at) * share
  }
  motion.shown = fits.map((fit) => {
    const [at, low, high] = fit
    const [, from, to] = motion.shown.find((own) => own[0] === at) ?? fit
    return [at, move(from, low, high - low), move(to, high, high - low)]
  })
  return moves
}

/** @module The progress of a motion over time. */

/** The numbers of a shape on their way. */
export type Way = {
  readonly aim: readonly number[]
  readonly from: readonly number[]
  /** The place in the last frame. */
  now: readonly number[]
  readonly to: readonly number[]
}

/** How far a motion is after some seconds. */
export type Progress = {
  /** The seconds after which the motion is over. */
  readonly end: number
  /**
   * Returns the numbers of a way. They start toward its aim. The aim is where
   * the last motion would come to rest by its speed, so a motion that replaces
   * another one keeps the speed.
   */
  readonly place: (way: Way, seconds: number) => readonly number[]
  /** The rate of the spring in radians for each second. */
  readonly rate: number
  /** Returns the share of the whole way. A curve that overshoots passes 1. */
  readonly shareAt: (seconds: number) => number
}

/**
 * The angle in radians at which a spring rests. It has less than 0.1% of its
 * way left.
 */
const rest = 9.4

/**
 * Makes a motion of a number of seconds. A spring is critically damped, so it
 * never bounces. `curve` turns a share of the time into a share of the way in
 * its place.
 */
export function create(
  seconds: number,
  curve?: (time: number) => number,
): Progress {
  const rate = (2 * Math.PI) / seconds
  const end = curve ? seconds : rest / rate
  const shareAt = (time: number) => {
    if (time >= end) return 1
    const angle = rate * time
    return curve ? curve(time / seconds) : 1 - (1 + angle) * Math.exp(-angle)
  }
  return {
    end,
    place({ aim, from, to }, time) {
      if (time >= end) return to
      const angle = rate * time
      return mix(mix(from, aim, angle / (1 + angle)), to, shareAt(time))
    },
    rate,
    shareAt,
  }
}

/** Returns the numbers between two lists. `share` counts from 0 to 1. */
export function mix(
  from: readonly number[],
  to: readonly number[],
  share: number,
): readonly number[] {
  return from.map((value, i) => value + ((to[i] ?? value) - value) * share)
}

/**
 * Returns where a way would come to rest by its speed, between its last place
 * and its goal.
 */
export function aimOf(
  way: Way,
  progress: Progress,
  seconds: number,
): readonly number[] {
  const { aim, from, now, to } = way
  const past = progress.place(way, Math.max(seconds - 0.001, 0))
  return mix(past, now, 1 + 1000 / progress.rate).map((value, i) => {
    const ends = [from, aim, to].map((list) => list[i] ?? value)
    return Math.min(Math.max(value, Math.min(...ends)), Math.max(...ends))
  })
}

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
  return {
    end,
    place({ aim, from, to }, time) {
      if (time >= end) return to
      const angle = rate * time
      const share = curve
        ? curve(time / seconds)
        : 1 - (1 + angle) * Math.exp(-angle)
      return from.map((value, i) => {
        const start = value + ((aim[i]! - value) * angle) / (1 + angle)
        return start + (to[i]! - start) * share
      })
    },
    rate,
  }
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
  const { place, rate } = progress
  const past = place(way, Math.max(seconds - 0.001, 0))
  return way.now.map((value, i) => {
    const ends = [way.from[i]!, way.aim[i]!, way.to[i]!]
    const aim = value + ((value - past[i]!) * 1000) / rate
    return Math.min(Math.max(aim, Math.min(...ends)), Math.max(...ends))
  })
}

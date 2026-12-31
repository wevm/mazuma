/** @module The progress of a motion over time. */
import type { Motion } from '../motion.js'

/** How far a motion is. Both numbers start at 0. */
export type Progress = {
  /**
   * The share of the way from the place at the start to the aim. The aim is where the last motion
   * would have ended by its speed, so a motion that replaces another one keeps the speed.
   */
  readonly drift: number
  /** The share of the way to the goal. At 1, the shape is at its goal. */
  readonly share: number
}

export type Tween = {
  readonly at: (seconds: number) => Progress
  /** The time in seconds after which the motion is over. */
  readonly end: number
  /** The rate of the drift in radians for each second. */
  readonly rate: number
}

/** The angle in radians at which a spring rests. It then has less than 0.1% of its way left. */
const rest = 9.4

const curves = {
  ease: [0.25, 0.1, 0.25, 1],
  'ease-in': [0.42, 0, 1, 1],
  'ease-in-out': [0.42, 0, 0.58, 1],
  'ease-out': [0, 0, 0.58, 1],
  linear: [0, 0, 1, 1],
} as const

/** Returns a cubic Bézier curve from 0 to 1, as CSS defines it. */
function bend([x1, y1, x2, y2]: readonly number[]): (time: number) => number {
  const at = (a: number, b: number, t: number) =>
    3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t * t * b + t ** 3
  return (time) => {
    let [low, high] = [0, 1]
    // Each step halves the distance, and 30 steps reach the precision of a pixel.
    for (let i = 0; i < 30; i++) {
      const middle = (low + high) / 2
      if (at(x1!, x2!, middle) < time) low = middle
      else high = middle
    }
    return at(y1!, y2!, low)
  }
}

/** Makes the progress for a number of seconds. A spring is critically damped and never bounces. */
export function create(seconds: number, curve: Motion['curve'] = 'spring'): Tween {
  const rate = (2 * Math.PI) / seconds
  const toDrift = (angle: number) => angle / (1 + angle)
  if (curve === 'spring') {
    const at = (time: number) => {
      const angle = rate * time
      return { drift: toDrift(angle), share: 1 - (1 + angle) * Math.exp(-angle) }
    }
    return { at, end: rest / rate, rate }
  }
  const bent = () => bend(typeof curve === 'string' ? curves[curve] : (curve as readonly number[]))
  const run = typeof curve === 'function' ? curve : bent()
  const at = (time: number) => ({ drift: toDrift(rate * time), share: run(time / seconds) })
  return { at, end: seconds, rate }
}

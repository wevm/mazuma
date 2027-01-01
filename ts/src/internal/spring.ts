/**
 * @module Moves positions without a bounce. A new goal continues from the
 * current speed.
 */
import * as Numbers from './numbers.js'

/** Below this distance in pixels, and this speed, a spring rests. */
const near = 0.01

/**
 * Moves a list of numbers as critically damped springs. `paint` draws them,
 * once for each frame. The result sets where to go, and how long the way takes
 * in seconds. A time of 0 jumps.
 */
export function spring(
  paint: (at: readonly number[]) => void,
): (goal: readonly number[], seconds: number) => void {
  let [at, goal, speed]: (readonly number[])[] = [[], [], []]
  let [frame, last, rate] = [0, 0, 0]

  const rest = () => {
    frame = 0
    at = goal!
    speed = goal!.map(() => 0)
  }
  const step = (now: number) => {
    // A frame after a pause must not jump ahead. The time of a first frame can
    // lie before the event that asked for it, and the parts must not move back.
    const seconds = Numbers.clamp((now - last) / 1000, 0, 0.05)
    last = now
    const decay = Math.exp(-rate * seconds)
    const push = goal!.map((end, i) => speed![i]! + rate * (at![i]! - end))
    speed = push.map((push, i) => (speed![i]! - rate * push * seconds) * decay)
    at = goal!.map(
      (end, i) => end + (at![i]! - end + push[i]! * seconds) * decay,
    )
    const isNear = (end: number, i: number) =>
      Math.abs(at![i]! - end) < near && Math.abs(speed![i]!) < near * rate
    if (goal!.every(isNear)) rest()
    else frame = requestAnimationFrame(step)
    paint(at!)
  }

  return (next, seconds) => {
    goal = next
    if (!seconds || !at!.length) {
      cancelAnimationFrame(frame)
      rest()
    } else if (!frame) {
      last = performance.now()
      frame = requestAnimationFrame(step)
    }
    rate = (2 * Math.PI) / seconds
    // New shapes start at the current position, before the first frame.
    paint(at!)
  }
}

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
  let goal: readonly number[] = []
  let springs: readonly (readonly [at: number, speed: number])[] = []
  let [frame, last, rate] = [0, 0, 0]

  const rest = () => {
    frame = 0
    springs = goal.map((end) => [end, 0])
  }
  const draw = () => paint(springs.map(([at]) => at))
  const step = (now: number) => {
    // A frame after a pause must not jump ahead. The time of a first frame can
    // lie before the event that asked for it, and the parts must not move back.
    const seconds = Numbers.clamp((now - last) / 1000, 0, 0.05)
    last = now
    const decay = Math.exp(-rate * seconds)
    let isMoving = false
    springs = goal.map((end, i) => {
      const [at, speed] = springs[i] ?? [end, 0]
      const push = speed + rate * (at - end)
      const far = (at - end + push * seconds) * decay
      const next = (speed - rate * push * seconds) * decay
      if (Math.abs(far) >= near || Math.abs(next) >= near * rate)
        isMoving = true
      return [end + far, next]
    })
    if (isMoving) frame = requestAnimationFrame(step)
    else rest()
    draw()
  }

  return (next, seconds) => {
    goal = next
    if (!seconds || !springs[0]) {
      cancelAnimationFrame(frame)
      rest()
    } else if (!frame) {
      last = performance.now()
      frame = requestAnimationFrame(step)
    }
    rate = (2 * Math.PI) / seconds
    // New shapes start at the current position, before the first frame.
    draw()
  }
}

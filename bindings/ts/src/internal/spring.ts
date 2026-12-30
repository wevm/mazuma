/** @module Moves positions without a bounce. A new goal continues from the current speed. */
import { clamp } from './dom.js'

export type Spring = {
  /** Sets where to go, and how long the way takes in seconds. A time of 0 jumps. */
  readonly aim: (goal: readonly number[], response: number) => void
  readonly stop: () => void
}

/** Below this distance in pixels, and this speed, a spring rests. */
const rest = 0.01

/**
 * Moves a list of numbers as critically damped springs.
 * @param paint Draws the positions. It runs once for each frame while they move.
 */
export function create(paint: (position: readonly number[]) => void): Spring {
  let position: number[] = []
  let speed: number[] = []
  let goal: readonly number[] = []
  let rate = 0
  let last = 0
  let frame = 0

  function step(now: number) {
    // A frame after a pause must not jump ahead. The time of a first frame can lie before the
    // event that asked for it, and the parts must not move back.
    const seconds = clamp((now - last) / 1000, 0, 0.05)
    last = now
    let moves = false
    const decay = Math.exp(-rate * seconds)
    for (let i = 0; i < goal.length; i++) {
      const end = goal[i]!
      const distance = position[i]! - end
      const push = speed[i]! + rate * distance
      position[i] = end + (distance + push * seconds) * decay
      speed[i] = (speed[i]! - rate * push * seconds) * decay
      if (Math.abs(position[i]! - end) > rest || Math.abs(speed[i]!) > rest * rate) moves = true
    }
    if (moves) frame = requestAnimationFrame(step)
    else {
      frame = 0
      position = [...goal]
      speed = goal.map(() => 0)
    }
    paint(position)
  }

  return {
    aim(next, response) {
      goal = next
      if (!response || position.length !== next.length) {
        cancelAnimationFrame(frame)
        frame = 0
        position = [...next]
        speed = next.map(() => 0)
        paint(position)
        return
      }
      rate = (2 * Math.PI) / response
      // New shapes start at the current position, before the first frame.
      paint(position)
      if (frame) return
      last = performance.now()
      frame = requestAnimationFrame(step)
    },
    stop() {
      cancelAnimationFrame(frame)
      frame = 0
    },
  }
}

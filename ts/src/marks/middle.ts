/** @module Words in the middle of a circle. */
import type { Mark } from '../chart.js'
import * as Circle from '../internal/circle.js'
import * as Round from '../internal/round.js'
import * as Text from '../internal/text.js'
import type { Paint } from '../internal/types.js'

/** Writes words in the middle of the circle of the first mark, such as `middle('65%')`. */
export function middle(text: string, options: middle.Options = {}): Mark {
  const { dx = 0, dy = 0, fill } = options
  return (scene) => {
    Round.open(scene)
    return () => {
      const {
        disc,
        theme: { quiet, sizes },
      } = scene
      const type = sizes?.legend ?? [13, 18]
      const [[x, y]] = Circle.fit(disc!.circle ?? {}, Round.areaOf(scene))
      const style = { 'text-anchor': 'middle', fill: fill ?? quiet }
      Text.write(scene, text, x + dx, y + dy + type[0] * 0.35, type, style)
    }
  }
}

export declare namespace middle {
  type Options = {
    /** Moves the words in pixels. */
    readonly dx?: number | undefined
    readonly dy?: number | undefined
    readonly fill?: Paint | undefined
  }
}

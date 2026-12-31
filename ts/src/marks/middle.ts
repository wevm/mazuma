/** @module Words in the middle of a circle. */
import type { Mark } from '../chart.js'
import * as Circle from '../internal/circle.js'
import * as Round from '../internal/round.js'
import * as Text from '../internal/text.js'
import type { Paint } from '../internal/types.js'

export declare namespace middle {
  type Options = {
    /** Moves the words in pixels. */
    readonly dx?: number | undefined
    readonly dy?: number | undefined
    readonly fill?: Paint | undefined
  }
}

/** Writes words in the middle of the circle of the first mark, such as `middle('65%')`. */
export const middle =
  (text: string, { dx = 0, dy = 0, fill }: middle.Options = {}): Mark =>
  (scene) => {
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

/** @module Words in the middle of a circle. */
import type * as Mark from './Mark.js'
import type * as Theme from './Theme.js'
import * as Circle from './internal/circle.js'
import * as Round from './internal/round.js'
import * as Text from './internal/text.js'

/**
 * Writes words in the middle of the circle of the first mark, such as
 * `Middle.create('65%')`.
 */
export function create(text: string, options: create.Options = {}): Mark.Mark {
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

export declare namespace create {
  type Options = {
    /** Moves the words in pixels. */
    readonly dx?: number | undefined
    readonly dy?: number | undefined
    readonly fill?: Theme.Paint | undefined
  }
}

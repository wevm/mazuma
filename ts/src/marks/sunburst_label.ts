/** @module The names in the slices of a sunburst. */
import { haloOf, typeOf } from '../internal/beside.js'
import * as Circle from '../internal/circle.js'
import { inkOf } from '../internal/ink.js'
import * as Round from '../internal/round.js'
import * as Text from '../internal/text.js'
import type { Words } from '../label.js'
import type { SunburstLabel } from './sunburst.js'

/** Writes the name of a slice when one direction has the space for it. */
export function sunburstLabel(
  options: sunburstLabel.Options = {},
): SunburstLabel {
  const { dx = 0, dy = 0, text } = options
  return (scene, part, slice, shade, { format }) => {
    const words = text
      ? Round.linesOf(scene, part, '', { format }, text)[0]!.text
      : part.name
    if (!words) return
    const type = typeOf(scene)
    const [size, line] = type
    const middle = Circle.middleOf(slice)
    // Level words are the easiest to read. A long name follows its ring, or its radius.
    const turn = [0, Circle.upright(90 - middle), Circle.upright(-middle)].find(
      (turn) => Circle.holds(slice, Text.width(words, type), line, turn),
    )
    if (turn === undefined) return
    const [left, top] = Circle.heartOf(slice)
    const [cosine, sine] = Circle.turnOf(turn)
    const x = left - sine * size * 0.35 + dx
    const y = top + cosine * size * 0.35 + dy
    const ink = inkOf(scene, part.series, shade)
    Text.write(scene, words, x, y, type, {
      'text-anchor': 'middle',
      transform: turn ? Text.turn(turn, x, y) : undefined,
      ...(ink ? { fill: ink } : haloOf(scene)),
    })
  }
}

export declare namespace sunburstLabel {
  type Options = {
    /** Moves the words in pixels. */
    readonly dx?: number | undefined
    readonly dy?: number | undefined
    /** Returns the words. Without it, a slice has its name. */
    readonly text?: ((words: Words) => string) | undefined
  }
}

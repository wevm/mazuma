/** @module The words of a funnel, in a column beside its stages. */
import * as Numbers from '../internal/numbers.js'
import * as Round from '../internal/round.js'
import * as Text from '../internal/text.js'
import type { Words } from '../label.js'
import { type FunnelLabel, space } from './funnel.js'

/** Writes the stages in a column. A thin line leads from a narrow stage to its words. */
export function funnelLabel(options: funnelLabel.Options = {}): FunnelLabel {
  const { dx = 0, dy = 0, text } = options
  return (scene, parts, mark) => {
    const { format = Numbers.plain } = mark
    const linesOf = (part: Round.Part) =>
      Round.linesOf(scene, part, format(part.value), mark, text)
    return {
      wide: parts.reduce(
        (most, part) => Math.max(most, Round.widthOf(linesOf(part))),
        0,
      ),
      write({ height, item, lower, middle, upper, y: top }, room) {
        const {
          disc,
          plot: [left, , across],
        } = scene
        const lines = linesOf(item)
        if (Round.heightOf(lines) > height + 6) return
        const y = top + height / 2
        const edge = middle + (upper + lower) / 4
        const column = left + across - room
        if (column - edge > space)
          disc!.lines.push([
            'line',
            {
              x1: edge + 6,
              y1: y,
              x2: column - 6,
              y2: y,
              ...Round.gridPen(scene),
            },
          ])
        const short = lines.map((line) => ({
          ...line,
          text: Text.fit(line.text, line.type, room + 0.5),
        }))
        Round.writeLines(scene, short, column + dx, y + dy, undefined)
      },
    }
  }
}

export declare namespace funnelLabel {
  type Options = {
    /** Moves the words in pixels. */
    readonly dx?: number | undefined
    readonly dy?: number | undefined
    /** Returns the words. Without it, the value stands above the name. */
    readonly text?: ((words: Words) => string) | undefined
  }
}

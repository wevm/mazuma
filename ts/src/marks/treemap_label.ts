/** @module The words in the nodes of a treemap. */
import { haloOf, typeOf } from '../internal/beside.js'
import { inkOf } from '../internal/ink.js'
import * as Numbers from '../internal/numbers.js'
import * as Round from '../internal/round.js'
import * as Text from '../internal/text.js'
import type { Words } from '../label.js'
import type { TreemapLabel } from './treemap.js'

/** Writes the name of a node in its corner, with the value below it. */
export function treemapLabel(options: treemapLabel.Options = {}): TreemapLabel {
  const { dx = 0, dy = 0, text } = options
  return (scene, part, [left, top, width, height], mark) => {
    const { format = Numbers.plain } = mark
    const type = typeOf(scene)
    const [size, line] = type
    const room = width - 12
    if (room < 18 || height < line + 6) return
    const words = text
      ? [Round.linesOf(scene, part, '', { format: mark.format }, text)[0]!.text]
      : [part.name, format(part.value)]
    const ink = inkOf(scene, part.series)
    let y = top + 5 + dy
    for (const [i, word] of words.entries()) {
      if (!word) continue
      if (y + line > top + height - 2) return
      const short = Text.fit(word, type, room)
      // A few letters say less than an empty rectangle, and a part of a number is wrong.
      const isLong = new TextEncoder().encode(short).length >= 6
      if (short !== word && (i || !isLong)) return
      Text.write(
        scene,
        short,
        left + 6 + dx,
        y + line / 2 + size * 0.35,
        type,
        {
          ...(ink ? { fill: ink } : haloOf(scene)),
        },
      )
      y += line + 1
    }
  }
}

export declare namespace treemapLabel {
  type Options = {
    /** Moves the words in pixels. */
    readonly dx?: number | undefined
    readonly dy?: number | undefined
    /** Returns the words. Without it, a node has its name and its value. */
    readonly text?: ((words: Words) => string) | undefined
  }
}

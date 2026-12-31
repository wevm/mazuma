/** @module The names and the amounts beside the nodes of a flow. */
import { typeOf } from '../internal/beside.js'
import { optionalOf } from '../internal/extent.js'
import * as Numbers from '../internal/numbers.js'
import * as Round from '../internal/round.js'
import * as Text from '../internal/text.js'
import type { Words } from '../label.js'
import type { FlowLabel } from './flow.js'

/** Writes words beside the nodes, from the largest one on. Words that cover others stay out. */
export function flowLabel(options: flowLabel.Options = {}): FlowLabel {
  const { dx = 0, dy = 0, offset = 6, text } = options
  return (scene, nodes, edge, room, mark) => {
    const { format = Numbers.plain, nodeGap = 16 } = mark
    const {
      plot: [, , across],
    } = scene
    const optional = optionalOf(scene)
    const type = typeOf(scene)
    const sorted = [...nodes].sort(
      ({ box: a, item: { value: one } }, { box: b, item: { value: other } }) =>
        other - one || a[1] - b[1],
    )
    for (const {
      box: [x, y, width, height],
      item,
    } of sorted) {
      const number = format(item.value)
      // Words at the last column stand on its left, because the card ends there.
      const isLeft = room > 0 && x > edge - 0.5
      const space = (room > 0 ? room : across - width) - offset - 4
      const tail = item.name ? ` ${number}` : number
      const words = text
        ? Text.fit(
            Round.linesOf(scene, item, '', mark, text)[0]!.text,
            type,
            space,
          )
        : Text.shorten(item.name, tail, type, space)
      // Without one letter of its name, a number would belong to any node.
      const isBare = words === ` ${number}` || Text.width(words, type) > space
      // Nodes without a gap leave no space for every name.
      if (!words || isBare || type[1] > height + nodeGap) continue
      const left = isLeft ? x - offset : x + width + offset
      const line = { text: words, type }
      Round.writeLines(
        scene,
        [line],
        left + dx,
        y + height / 2 + dy,
        isLeft ? 'end' : undefined,
        undefined,
        item,
      )
      optional.add(scene.texts.at(-1)!)
    }
  }
}

export declare namespace flowLabel {
  type Options = {
    /** Moves the words in pixels. */
    readonly dx?: number | undefined
    readonly dy?: number | undefined
    /** The distance from the node in pixels. @default 6 */
    readonly offset?: number | undefined
    /** Returns the words. Without it, a node has its name and its amount. */
    readonly text?: ((words: Words) => string) | undefined
  }
}

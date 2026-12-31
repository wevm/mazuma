/** @module The key number in the middle of a ring. */
import * as Circle from './internal/circle.js'
import { sizesOf } from './internal/frame.js'
import { runLate } from './internal/scene.js'
import * as Text from './internal/text.js'
import type { Push, Shape, Summary } from './internal/types.js'

/**
 * Places the key number in the hole of the first pie, such as `centered(total)`. A pie with a hole
 * below half of its radius keeps the number above the plot.
 */
export function centered(summary: Summary): Summary {
  return (scene) => {
    const { circle, isOpen, total } = scene.disc ?? {}
    const show = summary(scene)
    if (!show || !isOpen) return show
    // An empty ring has no number.
    if (!total) return undefined
    let title: Shape | undefined
    runLate(scene, () => {
      const {
        center: [x, y],
        inner,
      } = scene.disc!.first!
      const { caption } = sizesOf(scene)
      const lines: Parameters<Push>[] = []
      const words = show((...line) => lines.push(line))
      lines.push([caption[4]?.(words) ?? words, caption, scene.theme.quiet])
      const high = lines.reduce((sum, [, [, line]]) => sum + line, 0)
      // A half ring has its flat side at the center, so the words stand on it.
      let top = y - Circle.riseOf(circle!) * high - high / 2
      for (const [i, [text = '', type, fill]] of lines.entries()) {
        const [size, line] = type
        const short = Text.fit(text, type, inner * 1.7)
        const base = top + line / 2 + size * 0.35
        if (short)
          Text.write(scene, short, x, base, type, {
            'text-anchor': 'middle',
            fill,
          })
        // Without space for the number, the title is the strongest text.
        else if (!i && title) title[1]['fill'] = scene.theme.label
        top += line
      }
    })
    return () => {
      title = scene.texts[0]
      return ''
    }
  }
}

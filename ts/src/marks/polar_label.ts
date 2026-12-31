/** @module The values beside the bars of polar axes, or inside them. */
import { formatOf, haloOf, typeOf } from '../internal/beside.js'
import * as Circle from '../internal/circle.js'
import { inkOf } from '../internal/ink.js'
import type * as Numbers from '../internal/numbers.js'
import { placesOf } from '../internal/places.js'
import * as Round from '../internal/round.js'
import * as Text from '../internal/text.js'
import type { Words } from '../label.js'
import type { PolarLabel } from './polar_bar.js'

/** Writes the value of each bar. The words on a ring follow its direction. */
export function polarLabel(options: polarLabel.Options = {}): PolarLabel {
  return (scene, [base, values, entries]) => {
    const {
      dx = 0,
      dy = 0,
      format = formatOf(values),
      offset = 6,
      text: say,
      within,
    } = options
    const type = typeOf(scene)
    const [size, line] = type
    const places = entries.reduce(
      (most, { value }) => Math.max(most, placesOf(value)),
      0,
    )
    return (entry, slice, isRing) => {
      const { at, row, series, value } = entry
      const words = say
        ? say({
            category: base.scale.name(base, at),
            entry,
            format,
            name: scene.series[series]!.name,
            places,
            row,
            scene,
            value,
          })
        : format(value, places)
      const ink = within && inkOf(scene, series)
      const style = ink ? { fill: ink } : haloOf(scene)
      const { center, end, inner, outer, start } = slice
      const middle = (inner + outer) / 2
      if (!words) return
      if (!isRing) {
        const far = within ? middle : outer + offset + line / 2
        const [x, y] = Circle.polar(center, far, Circle.middleOf(slice))
        Round.writeLines(
          scene,
          [{ text: words, type }],
          x + dx,
          y + dy,
          'middle',
          style,
        )
        return
      }
      const far = Math.max(middle, 1)
      const half = Text.width(words, type) / 2
      const turn =
        ((((offset + half) / far) * 180) / Math.PI) * (end >= start ? 1 : -1)
      const angle = {
        end: end - turn,
        middle: Circle.middleOf(slice),
        past: end + turn,
        start: start + turn,
      }[within ?? 'past']
      // The words lie on the tangent, and they never stand on their heads.
      const lean = Circle.upright(90 - angle)
      const [cosine, sine] = Circle.turnOf(lean)
      const [left, top] = Circle.polar(center, far, angle)
      const x = left - sine * size * 0.35 + dx
      const y = top + cosine * size * 0.35 + dy
      Text.write(scene, words, x, y, type, {
        'text-anchor': 'middle',
        transform: lean ? Text.turn(lean, x, y) : undefined,
        ...style,
      })
    }
  }
}

export declare namespace polarLabel {
  type Options = {
    /** Moves the words in pixels. */
    readonly dx?: number | undefined
    readonly dy?: number | undefined
    /** Writes the values. Without it, they have the format of their axis. */
    readonly format?: Numbers.Format | undefined
    /** The distance from the end of the bar in pixels. @default 6 */
    readonly offset?: number | undefined
    /** Returns other words, such as `({ category }) => category`. */
    readonly text?: ((words: Words) => string) | undefined
    /** The place inside a bar. Without it, the words stand past its end. */
    readonly within?: 'end' | 'middle' | 'start' | undefined
  }
}

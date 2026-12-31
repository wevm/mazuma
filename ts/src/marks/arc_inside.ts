/** @module Words inside the slices of a pie. */
import { haloOf } from '../internal/beside.js'
import * as Circle from '../internal/circle.js'
import { inkOf } from '../internal/ink.js'
import * as Round from '../internal/round.js'
import type { Words } from '../label.js'
import type { ArcLabel } from './arc.js'

/** Writes words in the slices of a pie. A slice without space for them has none. */
export function arcInside(options: arcInside.Options = {}): ArcLabel {
  const { dx = 0, dy = 0, isCentered, text } = options
  return (scene, _, mark) => (pieces) => {
    for (const { item, slice } of pieces) {
      const lines = Round.linesOf(
        scene,
        item,
        Round.percentOf(item.share),
        mark,
        text,
      )
      const shown = isCentered ? lines : lines.slice(0, 1)
      const [width, height] = [Round.widthOf(shown), Round.heightOf(shown)]
      if (!isCentered && !Circle.holds(slice, width, height)) continue
      const [x, y] = isCentered ? slice.center : item.at
      const ink = inkOf(scene, item.series)
      const style = isCentered ? undefined : ink ? { fill: ink } : haloOf(scene)
      Round.writeLines(scene, shown, x + dx, y + dy, 'middle', style, item)
    }
  }
}

export declare namespace arcInside {
  type Options = {
    /** Moves the words in pixels. */
    readonly dx?: number | undefined
    readonly dy?: number | undefined
    /** `true` puts the words in the middle of the whole circle, as for one value of a ring. */
    readonly isCentered?: boolean | undefined
    /** Returns the words. Without it, a slice has its percentage. */
    readonly text?: ((words: Words) => string) | undefined
  }
}

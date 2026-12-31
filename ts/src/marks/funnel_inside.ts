/** @module Words on the stages of a funnel. */
import { beside, haloOf, type Side, typeOf } from '../internal/beside.js'
import { inkOf } from '../internal/ink.js'
import * as Numbers from '../internal/numbers.js'
import * as Round from '../internal/round.js'
import * as Text from '../internal/text.js'
import type { Rect } from '../internal/types.js'
import type { Words } from '../label.js'
import type { place } from '../place.js'
import type { FunnelLabel } from './funnel.js'

/** Writes the words on each stage, or at one of its sides. */
export function funnelInside(options: funnelInside.Options = {}): FunnelLabel {
  return (scene, _, mark) => ({
    wide: 0,
    write({ height, item, lower, middle, upper, y: top }) {
      const {
        anchor = 'start',
        dx = 0,
        dy = 0,
        offset = 5,
        position = 'center',
        text,
      } = options
      const { format = Numbers.plain } = mark
      const type = typeOf(scene)
      const [line] = Round.linesOf(scene, item, format(item.value), mark, text)
      const words = line!.text
      const isSpot = typeof position !== 'string'
      const has = (side: place.Edge) =>
        Number(!isSpot && position.includes(side))
      const side: Side = [
        has('right') - has('left'),
        has('bottom') - has('top'),
      ]
      const [across, down] = isSpot ? [-1, -1] : side
      const mean = (upper + lower) / 2
      // Words beside a stage start at its slanted edge, and not at its widest point.
      const wide = [upper, across ? mean : Math.max(upper, lower), lower][
        down + 1
      ]!
      const box: Rect = [middle - wide / 2, top, wide, height]
      const isIn = isSpot || position.startsWith('inside')
      const spot = isSpot
        ? {
            anchor,
            isInside:
              position[0] >= 0 &&
              position[0] <= wide &&
              position[1] >= 0 &&
              position[1] <= height,
            x: box[0] + position[0],
            y: top + position[1],
          }
        : beside(box, side, type, isIn)
      const away = isSpot ? 0 : (offset - 5) * (isIn ? -1 : 1)
      // Words that are wider than the stage need a color for the card as well.
      const steep = (Math.abs(upper - lower) * type[1]) / height / 2
      const isWide = Text.width(words, type) > mean - steep
      const ink =
        isWide || !spot.isInside ? undefined : inkOf(scene, item.series)
      Text.write(
        scene,
        words,
        spot.x + across * away + dx,
        spot.y + down * away + dy,
        type,
        {
          'text-anchor': spot.anchor === 'start' ? undefined : spot.anchor,
          ...(ink ? { fill: ink } : haloOf(scene)),
        },
      )
    },
  })
}

export declare namespace funnelInside {
  type Options = Pick<place.Options, 'anchor' | 'dx' | 'dy' | 'position'> & {
    /** The distance from the edge of the stage in pixels. @default 5 */
    readonly offset?: number | undefined
    /** Returns the words. Without it, a stage has its value. */
    readonly text?: ((words: Words) => string) | undefined
  }
}

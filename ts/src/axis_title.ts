/** @module The title of an axis. */
import { writeInside } from './internal/extent.js'
import { sizesOf } from './internal/frame.js'
import * as Text from './internal/text.js'
import type { Title } from './internal/types.js'

/** Names an axis. An upright axis has its title on top of its labels, where it reads level. */
export function axisTitle(
  text: string,
  options: axisTitle.Options = {},
): Title {
  const { isTurned = false } = options
  const title: Title = (scene, seat) => {
    const { axis: type } = sizesOf(scene)
    const [size, line, , , toCase] = type as Text.Type
    const { isLevel, side } = seat
    const isBeside = isLevel || isTurned
    return {
      draw() {
        const {
          plot: [x, y, across, down],
        } = scene
        const far = seat.offset + seat.space
        const isLeft = side === 'left'
        const place = (left: number, low: number, anchor?: string) =>
          writeInside(scene, toCase?.(text) ?? text, left, low, type, {
            'text-anchor': anchor,
            fill: scene.theme.quiet,
          })
        if (side === 'bottom')
          return place(x + across / 2, y + down + far - size * 0.25, 'middle')
        if (side === 'top')
          return place(x + across / 2, y - far + size * 0.8, 'middle')
        if (!isTurned)
          return place(
            isLeft ? x - far : x + across + far,
            y - line,
            isLeft ? undefined : 'end',
          )
        const left = isLeft ? x - far + size * 0.8 : x + across + far
        return Text.write(
          scene,
          toCase?.(text) ?? text,
          left,
          y + down / 2,
          type,
          {
            'text-anchor': 'middle',
            transform: Text.turn(-90, left, y + down / 2),
            fill: scene.theme.quiet,
          },
        )
      },
      space: isBeside ? line + 4 : 0,
      top: isBeside ? 0 : line + 4,
    }
  }
  return Object.assign(title, { text })
}

export declare namespace axisTitle {
  type Options = {
    /** Whether the title of an upright axis reads from bottom to top beside its labels. */
    readonly isTurned?: boolean | undefined
  }
}

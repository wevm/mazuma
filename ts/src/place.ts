/** @module The place and the paint of the words beside a mark. */
import {
  add,
  beside,
  haloOf,
  riseOf,
  type Side,
  typeOf,
} from './internal/beside.js'
import { extentOf, optionalOf } from './internal/extent.js'
import { inkOf } from './internal/ink.js'
import { veil } from './internal/paint.js'
import { runLate } from './internal/scene.js'
import * as Text from './internal/text.js'
import type { Paint, Scene, Shape } from './internal/types.js'
import type { Place } from './label.js'

/** Places the words of a label, such as `place({ background: 0.7, position: 'inside_top' })`. */
export function place(options: place.Options = {}): Place {
  return {
    isFixed: options.position !== undefined,
    write(scene, text, preset, box, entry) {
      const {
        anchor = 'start',
        background,
        dx = 0,
        dy = 0,
        maxWidth,
        position,
        rotate,
      } = options
      const type = typeOf(scene)
      const spot = (() => {
        if (!position) return preset
        if (typeof position !== 'string') {
          const [x, y] = position
          const isInside = x >= 0 && x <= box[2] && y >= 0 && y <= box[3]
          return { anchor, isInside, x: box[0] + x, y: box[1] + y }
        }
        const has = (side: place.Edge) => Number(position.includes(side))
        const side: Side = [
          has('right') - has('left'),
          has('bottom') - has('top'),
        ]
        return beside(box, side, type, position.startsWith('inside'))
      })()
      const isBoxed = background !== undefined
      const isBare = isBoxed || !spot.isInside
      const ink =
        isBare || !entry
          ? undefined
          : entry.slot === undefined
            ? entry.ink
            : inkOf(scene, entry.series)
      const lines = maxWidth ? Text.wrap(text, type, maxWidth) : [text]
      return lines.map((line, i) => {
        const x = spot.x + dx
        const y = spot.y + (dy + (i - (lines.length - 1) / 2) * type[1])
        const shape = add(
          scene,
          line,
          { ...spot, x, y },
          {
            transform: rotate ? Text.turn(rotate, x, y) : undefined,
            ...(isBoxed || ink ? {} : haloOf(scene)),
            fill: options.fill ?? ink ?? scene.theme.label,
          },
        )
        if (isBoxed) addBox(scene, shape, background)
        return shape
      })
    },
  }
}

export declare namespace place {
  type Edge = 'bottom' | 'left' | 'right' | 'top'
  type Options = {
    /** The part of the words that lies at a place in pixels. @default 'start' */
    readonly anchor?: 'end' | 'middle' | 'start' | undefined
    /** The opacity of a box behind the words, from 0 to 1. It has the color of the card. */
    readonly background?: number | undefined
    /** Moves the words to the right in pixels. */
    readonly dx?: number | undefined
    /** Moves the words down in pixels. */
    readonly dy?: number | undefined
    readonly fill?: Paint | undefined
    /** The width in pixels at which the words continue on a new line. */
    readonly maxWidth?: number | undefined
    /** A side of the mark, or pixels from its top left corner. */
    readonly position?:
      | Edge
      | `inside_${Edge | `${'bottom' | 'top'}_${'left' | 'right'}`}`
      | 'center'
      | readonly [x: number, y: number]
      | undefined
    /** Degrees, clockwise. */
    readonly rotate?: number | undefined
  }
}

/** Adds a box behind a text. A text can still move, so its box comes after every mark. */
function addBox(scene: Scene, text: Shape, opacity: number): void {
  // The texts settle first.
  optionalOf(scene)
  if (!scene.boxes) {
    scene.boxes = new Map()
    runLate(scene, () => {
      const { boxes, texts } = scene
      const all = texts.flatMap((own) =>
        boxes!.has(own) ? [boxOf(scene, own), own] : [own],
      )
      texts.splice(0, texts.length, ...all)
    })
  }
  scene.boxes.set(text, opacity)
}

function boxOf(scene: Scene, text: Shape): Shape {
  const [, { transform }, words] = text
  const type = typeOf(scene)
  const { left, low } = extentOf(text, type)
  const [x, y] = [left - 4, low - riseOf(type) - 4]
  const [width, height] = [
    Text.width(words as string, type) + 8,
    riseOf(type) + 8,
  ]
  const fill = veil(scene.theme.background, scene.boxes!.get(text)!)
  return ['rect', { x, y, width, height, rx: 3, transform, fill }]
}

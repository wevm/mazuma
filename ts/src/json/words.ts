/** @module Words in the middle of a circle in chart files. */
import type { Theme } from '../internal/types.js'
import type { layered } from '../layered.js'
import { middle } from '../marks/middle.js'
import { fillOf } from './paints.js'
import * as Reader from './reader.js'

/** Reads fixed words for the middle of a circle. */
export function wordsOf(own: Reader.Reader, theme: Theme): layered.Layer {
  const words = Reader.open(own.value['text'], own.place('text'), 'value')
  const fill = fillOf(own, theme)
  return {
    layer: Reader.number(own, 'layer', -1e6, 1e6),
    mark: middle(Reader.text(words, 'value') ?? '', {
      dx: Reader.number(own, 'dx', -4096, 4096),
      dy: Reader.number(own, 'dy', -4096, 4096),
      fill: typeof fill === 'string' ? undefined : fill,
    }),
  }
}

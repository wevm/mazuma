/** @module Words in the middle of a circle in chart files. */
import type { Theme } from '../internal/types.js'
import type { layered } from '../layered.js'
import { middle } from '../marks/middle.js'
import * as Marks from './marks.js'
import { fillOf } from './paints.js'
import * as Reader from './reader.js'

/** Reads fixed words for the middle of a circle. */
export function wordsOf(
  mark: unknown,
  path: string,
  theme: Theme,
): layered.Layer {
  const own = Reader.open(mark, path, 'dx dy fill layer text type')
  Marks.check(own, 'text')
  const fill = fillOf(own, theme)
  const words = own.value['text']
  if (typeof words !== 'object')
    throw new Reader.FileError(
      own.place('text'),
      'a text in a circle is fixed, as in {"value": "…"}',
    )
  return {
    layer: Reader.number(own, 'layer', -1e6, 1e6),
    mark: middle((words as { readonly value: string }).value, {
      dx: Reader.number(own, 'dx', -4096, 4096),
      dy: Reader.number(own, 'dy', -4096, 4096),
      fill: typeof fill === 'string' ? undefined : fill,
    }),
  }
}

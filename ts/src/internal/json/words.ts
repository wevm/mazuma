/** @module Words in the middle of a circle in chart files. */
import type * as Mark from '../../Mark.js'
import * as Middle from '../../Middle.js'
import type * as Theme from '../../Theme.js'
import * as Marks from './marks.js'
import { fillOf } from './paints.js'
import * as Reader from './reader.js'

/** Reads fixed words for the middle of a circle. */
export function wordsOf(
  mark: unknown,
  path: string,
  theme: Theme.Theme,
): Mark.layered.Layer {
  const own = Reader.open(mark, path, 'dx dy fill layer text type')
  Marks.check(own, 'text')
  const fill = fillOf(own, theme)
  const words = own.value['text']
  if (typeof words !== 'object')
    throw new Reader.FileError({
      path: own.place('text'),
      reason: 'a text in a circle is fixed, as in {"value": "…"}',
    })
  return {
    layer: Reader.number(own, 'layer', -1e6, 1e6),
    mark: Middle.create((words as { readonly value: string }).value, {
      dx: Reader.number(own, 'dx', -4096, 4096),
      dy: Reader.number(own, 'dy', -4096, 4096),
      fill: typeof fill === 'string' ? undefined : fill,
    }),
  }
}

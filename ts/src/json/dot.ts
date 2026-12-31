/** @module Dots in chart files. */
import { dot as mark } from '../marks/dot.js'
import { sizeScale } from '../size_scale.js'
import { circle, diamond, plus, square, star, triangle, wye } from '../symbols.js'
import * as Reader from './reader.js'
import type { Registration } from './registry.js'
import * as Spots from './spots.js'

const shapes = 'expected circle, cross, diamond, square, star, triangle, or wye'
const symbols = { circle, cross: plus, diamond, square, star, triangle, wye }

export const dot: Registration = {
  marks: {
    dot: {
      keys: 'label size size_range symbol',
      read(found, context) {
        const { own, x, y } = found
        const [first, second] = [x[0], y[0]]
        const absent = first === undefined ? 'x' : 'y'
        if (first === undefined || second === undefined)
          throw new Reader.FileError(own.place(absent), 'a dot needs a place')
        const { x: places, y: values, ...options } = Spots.optionsOf(found, context)
        return mark({
          ...options,
          size: sizeOf(own),
          symbol: Reader.choice(own, 'symbol', symbols, shapes),
          x: places ?? first,
          y: values ?? second,
        })
      },
    },
  },
}

/** Reads a diameter, or a field that sets the area. */
function sizeOf(own: Reader.Reader) {
  const { size, size_range: range } = own.value
  const ends = range === undefined ? undefined : Reader.pair(own, 'size_range', 0, 4096)
  if (ends && ends[0] > ends[1])
    throw new Reader.FileError(own.place('size_range'), 'the smaller diameter comes first')
  return typeof size === 'string' ? sizeScale(size, ends) : Reader.number(own, 'size', 1e-9, 4096)
}

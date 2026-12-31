/** @module Dots in chart files. */
import { dot as mark } from '../marks/dot.js'
import { sizeScale } from '../size_scale.js'
import {
  circle,
  diamond,
  plus,
  square,
  star,
  triangle,
  wye,
} from '../symbols.js'
import * as Marks from './marks.js'
import * as Reader from './reader.js'
import type { Found, Registration } from './registry.js'
import * as Rows from './rows.js'
import * as Spots from './spots.js'

const shapes = 'expected circle, cross, diamond, square, star, triangle, or wye'
const symbols = { circle, cross: plus, diamond, square, star, triangle, wye }

export const dot: Registration = {
  marks: {
    dot: {
      keys: `${Marks.shaped} label size size_range symbol`,
      read(found, context) {
        const {
          own,
          x: [first],
          y: [second],
        } = found
        const {
          x: places,
          y: values,
          ...options
        } = Spots.optionsOf(found, context)
        return mark({
          ...options,
          size: sizeOf(found),
          symbol: Reader.choice(own, 'symbol', symbols, shapes),
          x: places ?? first!,
          y: values ?? second!,
        })
      },
    },
  },
}

/** Reads a diameter, or a field that sets the area. */
function sizeOf(found: Found) {
  const { data, own } = found
  const { size } = own.value
  Marks.check(own, 'size')
  if (typeof size === 'number' && !(size > 0 && size <= 4096))
    throw new Reader.FileError(
      own.place('size'),
      'expected a diameter above 0 pixels',
    )
  const reason = 'expected two diameters, the smaller one first'
  const ends = Reader.pair(own, 'size_range', 0, 4096, reason)
  if (ends && ends[0] > ends[1])
    throw new Reader.FileError(own.place('size_range'), reason)
  if (typeof size === 'string') {
    Rows.checkCells(data, size, own.path)
    return sizeScale(size, ends)
  }
  // A fixed text is no size.
  return typeof size === 'number' ? size : undefined
}

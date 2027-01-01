/** @module Dots in chart files. */
import * as Dot from '../../Dot.js'
import * as Marker from '../../Marker.js'
import * as Scale from '../../Scale.js'
import * as Marks from './marks.js'
import * as Reader from './reader.js'
import type { Found, Registration } from './registry.js'
import * as Rows from './rows.js'
import * as Spots from './spots.js'

const shapes = 'expected circle, cross, diamond, square, star, triangle, or wye'
const symbols = {
  circle: Marker.circle,
  cross: Marker.plus,
  diamond: Marker.diamond,
  square: Marker.square,
  star: Marker.star,
  triangle: Marker.triangle,
  wye: Marker.wye,
}

/** Reads the dots of a file. */
export const dot: Registration = {
  marks: {
    dot: {
      keys: `${Marks.shaped} label size size_range symbol`,
      read(found, context) {
        const {
          own,
          x: [first = ''],
          y: [second = ''],
        } = found
        const {
          x: places,
          y: values,
          ...options
        } = Spots.optionsOf(found, context)
        return Dot.create({
          ...options,
          size: sizeOf(found),
          symbol: Reader.choice(own, 'symbol', symbols, shapes),
          // The check of the cells comes later, and it asks for both places.
          x: places ?? first,
          y: values ?? second,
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
    throw new Reader.FileError({
      path: own.place('size'),
      reason: 'expected a diameter above 0 pixels',
    })
  const reason = 'expected two diameters, the smaller one first'
  const ends = Reader.pair(own, 'size_range', 0, 4096, reason)
  if (ends && ends[0] > ends[1])
    throw new Reader.FileError({ path: own.place('size_range'), reason })
  if (typeof size === 'string') {
    Rows.checkCells(data, size, own.path)
    return Scale.size(size, ends)
  }
  // A fixed text is no size.
  return typeof size === 'number' ? size : undefined
}

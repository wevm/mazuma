/** @module Words at the places of the data in chart files. */
import type { Channel } from '../internal/spots.js'
import { text as mark } from '../marks/text.js'
import { number } from '../number.js'
import * as Labels from './labels.js'
import { fillOf } from './paints.js'
import * as Reader from './reader.js'
import type { Registration } from './registry.js'

/** The keys of a mark with a shape. Words have a color alone. */
const shaped = ['dash', 'ends', 'fill_opacity', 'opacity', 'stroke', 'stroke_width']

export const text: Registration = {
  marks: {
    text: {
      keys: `${Labels.keys} at max_width offset text`,
      read({ axis, data, isUpright, own, x, y }, { theme }) {
        const { place, value } = own
        const wrong = shaped.find((key) => value[key] !== undefined)
        if (wrong) throw new Reader.FileError(place(wrong), 'unknown key, a text takes a color')
        if (!x.length || !y.length) throw new Reader.FileError(own.path, 'text needs x and y')
        const { fill } = value
        const { gradient, pattern } = (typeof fill === 'object' ? fill : {}) as Reader.Json
        if (typeof fill === 'string' || (gradient ?? pattern) !== undefined)
          throw new Reader.FileError(place('fill'), 'a text has one color')
        const format = Reader.text(own, 'format')
        const channel = (key: string) => value[key] as Channel | undefined
        return mark({
          ...Labels.placeOf(own),
          at: Reader.choice(own, 'at', {
            each: undefined, first: 'first', last: 'last', max: 'max', min: 'min',
          }),
          axis,
          data: value['data'] === undefined ? undefined : data,
          fill: fillOf(own, theme) as Exclude<ReturnType<typeof fillOf>, string>,
          format: format === undefined ? undefined : number(format),
          isUpright,
          maxWidth: Reader.number(own, 'max_width', 1, 4096),
          text: channel('text'),
          x: channel('x'), x1: channel('x1'), x2: channel('x2'),
          y: channel('y'), y1: channel('y1'), y2: channel('y2'),
        })
      },
    },
  },
}

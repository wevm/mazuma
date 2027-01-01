/** @module Words at the places of the data in chart files. */
import * as Words from '../../Words.js'
import type { Channel } from '../spots.js'
import * as Labels from './labels.js'
import * as Marks from './marks.js'
import { fillOf } from './paints.js'
import * as Reader from './reader.js'
import type { Registration } from './registry.js'
import * as Rows from './rows.js'

/** Reads the words of a file at the places of its data. */
export const text: Registration = {
  marks: {
    text: {
      // Words have a color alone.
      keys: `${Marks.common} ${Labels.keys} at max_width text`,
      read({ axis, data, isUpright, own }, { theme }) {
        const { place, value } = own
        const { fill } = value
        const { gradient, pattern } = Object(fill) as Reader.Json
        if (gradient !== undefined || pattern !== undefined)
          throw new Reader.FileError({
            path: place('fill'),
            reason: 'a text has one color, and no gradient or pattern',
          })
        Marks.check(own, 'text')
        Rows.find(data, value['text'], own.place('text'))
        const channel = (key: string) => value[key] as Channel | undefined
        return Words.create({
          ...Labels.placeOf(own),
          at: Reader.choice(
            own,
            'at',
            {
              each: undefined,
              first: 'first',
              last: 'last',
              max: 'max',
              min: 'min',
            },
            'expected each, first, last, max, or min',
          ),
          axis,
          data: value['data'] === undefined ? undefined : data,
          fill: fillOf(own, theme) as Exclude<
            ReturnType<typeof fillOf>,
            string
          >,
          format: Labels.formatOf(own),
          isUpright,
          maxWidth: Reader.number(own, 'max_width', 1, 4096),
          text: channel('text'),
          x: channel('x'),
          x1: channel('x1'),
          x2: channel('x2'),
          y: channel('y'),
          y1: channel('y1'),
          y2: channel('y2'),
        })
      },
    },
  },
}

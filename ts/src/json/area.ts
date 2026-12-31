/** @module Areas in chart files. */
import { area as mark } from '../marks/area.js'
import * as Lines from './lines.js'
import * as Reader from './reader.js'
import type { Registration } from './registry.js'

export const area: Registration = {
  marks: {
    area: {
      isSeries: true,
      keys: `${Lines.keys} line`,
      read: (found, context) =>
        mark({
          ...Lines.optionsOf(found, context),
          line: Reader.flag(found.own, 'line'),
        }),
    },
  },
}

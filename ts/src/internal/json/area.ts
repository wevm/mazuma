/** @module Areas in chart files. */
import * as Area from '../../Area.js'
import * as Lines from './lines.js'
import * as Reader from './reader.js'
import type { Registration } from './registry.js'

/** Reads the areas of a file. */
export const area: Registration = {
  marks: {
    area: {
      isSeries: true,
      keys: `${Lines.keys} line`,
      read: (found, context) =>
        Area.create({
          ...Lines.optionsOf(found, context),
          line: Reader.flag(found.own, 'line'),
        }),
    },
  },
}

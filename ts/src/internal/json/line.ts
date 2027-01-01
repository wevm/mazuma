/** @module Lines in chart files. */
import * as Line from '../../Line.js'
import * as Lines from './lines.js'
import type { Registration } from './registry.js'

/** Reads the lines of a file. */
export const line: Registration = {
  marks: {
    line: {
      isSeries: true,
      keys: Lines.keys,
      read: (found, context) => Line.create(Lines.optionsOf(found, context)),
    },
  },
}

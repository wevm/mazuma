/** @module Lines in chart files. */
import { line as mark } from '../marks/line.js'
import * as Lines from './lines.js'
import type { Registration } from './registry.js'

export const line: Registration = {
  marks: {
    line: {
      isSeries: true,
      keys: Lines.keys,
      read: (found, context) => mark(Lines.optionsOf(found, context)),
    },
  },
}

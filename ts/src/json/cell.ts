/** @module Cells in chart files. */
import { cell as mark } from '../marks/cell.js'
import * as Marks from './marks.js'
import type { Registration } from './registry.js'
import * as Spots from './spots.js'

export const cell: Registration = {
  marks: {
    cell: {
      isGrid: true,
      keys: `${Marks.shaped} label`,
      read: (found, context) => mark(Spots.optionsOf(found, context)),
    },
  },
}

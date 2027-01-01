/** @module Cells in chart files. */
import * as Cell from '../../Cell.js'
import * as Marks from './marks.js'
import type { Registration } from './registry.js'
import * as Spots from './spots.js'

/** Reads the cells of a file. */
export const cell: Registration = {
  marks: {
    cell: {
      isGrid: true,
      keys: `${Marks.shaped} label`,
      read: (found, context) => Cell.create(Spots.optionsOf(found, context)),
    },
  },
}

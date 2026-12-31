/** @module What a chart from a file does on a page. */
import { ruleCursor } from '../cursor.js'
import { keys } from '../keys.js'
import { tooltip as part } from '../tooltip.js'
import * as Reader from './reader.js'
import type { Registration } from './registry.js'

export const tooltip: Registration = {
  chart: {
    keys: 'tooltip',
    read(own, _, { found }) {
      if (Reader.flag(own, 'tooltip') === false) return {}
      // Bars show the active position by themselves.
      const hasLines = found.some(({ kind }) => kind.isSeries && !kind.isNamed)
      return { parts: [part(), ...(hasLines ? [ruleCursor()] : []), keys()] }
    },
  },
}

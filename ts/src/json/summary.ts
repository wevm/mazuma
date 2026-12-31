/** @module The key number in chart files. */
import { average, last, total } from '../summary.js'
import * as Reader from './reader.js'
import type { Registration } from './registry.js'

export const summary: Registration = {
  chart: {
    keys: 'summary',
    read: (own) => ({
      summary: Reader.choice(
        own,
        'summary',
        { average, last, total },
        'expected "average", "last", or "total"',
      ),
    }),
  },
}

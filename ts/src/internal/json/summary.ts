/** @module The key number in chart files. */
import * as Summary from '../../Summary.js'
import * as Reader from './reader.js'
import type { Registration } from './registry.js'

/** Reads which key number a chart shows. */
export const summary: Registration = {
  chart: {
    keys: 'summary',
    read: (own) => ({
      summary: Reader.choice(
        own,
        'summary',
        { average: Summary.average, last: Summary.last, total: Summary.total },
        'expected "average", "last", or "total"',
      ),
    }),
  },
}

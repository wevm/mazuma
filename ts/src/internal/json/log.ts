/** @module The scale for logarithms in chart files. */
import * as Scale from '../../Scale.js'
import * as Reader from './reader.js'
import type { Registration } from './registry.js'

/** Names the scale for logarithms. */
export const log: Registration = {
  scales: {
    log: ({ path }): Scale.Scale => ({
      ...Scale.log,
      fit: Reader.placed(path, Scale.log.fit),
    }),
  },
}

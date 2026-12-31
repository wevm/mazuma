/** @module The scale for logarithms in chart files. */
import type { Scale } from '../internal/types.js'
import { log as scale } from '../scales/log.js'
import * as Reader from './reader.js'
import type { Registration } from './registry.js'

export const log: Registration = {
  scales: {
    log: ({ path }): Scale => ({
      ...scale,
      fit: Reader.placed(path, scale.fit),
    }),
  },
}

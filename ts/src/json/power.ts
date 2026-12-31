/** @module The scale for powers in chart files. */
import { power as scale } from '../scales/power.js'
import * as Reader from './reader.js'
import type { Registration } from './registry.js'

export const power: Registration = {
  scales: { power: (own) => scale(Reader.number(own, 'exponent', 0.01, 10)) },
}

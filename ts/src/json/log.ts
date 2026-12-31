/** @module The scale for logarithms in chart files. */
import { log as scale } from '../scales/log.js'
import type { Registration } from './registry.js'

export const log: Registration = { scales: { log: scale } }

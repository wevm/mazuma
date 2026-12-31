/** @module The scale for dates in chart files. */
import { time as scale } from '../scales/time.js'
import type { Registration } from './registry.js'

export const time: Registration = { scales: { time: scale } }

/** @module The scale for dates in chart files. */
import * as Scale from '../../Scale.js'
import type { Registration } from './registry.js'

export const time: Registration = { scales: { time: Scale.time } }

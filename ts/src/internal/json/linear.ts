/** @module The scale for numbers in chart files. */
import * as Scale from '../../Scale.js'
import type { Registration } from './registry.js'

/** Names the scale for numbers. */
export const linear: Registration = { scales: { linear: Scale.linear } }

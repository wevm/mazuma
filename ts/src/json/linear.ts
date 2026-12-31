/** @module The scale for numbers in chart files. */
import { linear as scale } from '../scales/linear.js'
import type { Registration } from './registry.js'

export const linear: Registration = { scales: { linear: scale } }

/** @module How a chart from a file moves on a page. The theme has the times, and no key does. */
import { keepColors } from '../keep_colors.js'
import { morph } from '../morph.js'
import { motion as part } from '../motion.js'
import type { Registration } from './registry.js'

export const motion: Registration = {
  chart: {
    read: (_, { parts = [] }) => ({ parts: [...parts, keepColors(), part({ morph })] }),
  },
}

/** @module How a chart from a file moves on a page. The theme has the times, and no key does. */
import { keepColors } from '../keep_colors.js'
import { morph } from '../morph.js'
import { motion as part } from '../motion.js'
import type { Registration } from './registry.js'

export const motion: Registration = {
  chart: {
    read: (_, { parts = [] }, { found }) => {
      // The numbers of a circle have no straight way, so a round chart stands still.
      if (!found[0]) return {}
      return { parts: [...parts, keepColors(), part({ morph })] }
    },
  },
}

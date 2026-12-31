/** @module How a chart from a file moves on a page. The theme has the times, and no key does. */
import { keepColors } from '../keep_colors.js'
import { morph } from '../morph.js'
import { motion as part } from '../motion.js'
import { turn } from '../turn.js'
import type { Registration } from './registry.js'

export const motion: Registration = {
  chart: {
    read(_, { parts = [] }, { options: { motion, onMotion } }) {
      if (motion === false) return { parts: [...parts, keepColors()] }
      return {
        parts: [
          ...parts,
          keepColors(),
          part({ morph, onMotion, turn, ...motion }),
        ],
      }
    },
  },
}

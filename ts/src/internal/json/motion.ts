/**
 * @module How a chart from a file moves on a page. The theme has the times, and
 * no key does.
 */
import * as KeepColors from '../../KeepColors.js'
import * as Morph from '../../Morph.js'
import * as Motion from '../../Motion.js'
import type { Registration } from './registry.js'

/** Moves the marks of a chart, and keeps their colors. */
export const motion: Registration = {
  chart: {
    read(_, { parts = [] }, { options: { motion, onMotion } }) {
      if (motion === false) return { parts: [...parts, KeepColors.create()] }
      return {
        parts: [
          ...parts,
          KeepColors.create(),
          Motion.create({
            morph: Morph.lines,
            onMotion,
            turn: Morph.round,
            ...motion,
          }),
        ],
      }
    },
  },
}

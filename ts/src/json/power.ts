/** @module The scale for powers in chart files. */
import type { Scale } from '../internal/types.js'
import { power as scale } from '../scales/power.js'
import * as Reader from './reader.js'
import type { Registration } from './registry.js'

export const power: Registration = {
  scales: {
    power(own): Scale {
      const plain = scale(Reader.number(own, 'exponent', 0.01, 10))
      return {
        ...plain,
        fit(track, scene) {
          plain.fit(track, scene)
          const { bend, hi, lo } = track
          const length = bend!(hi) - bend!(lo)
          if (hi > lo && !(length > 0 && length < Infinity))
            throw new Reader.FileError(
              own.place('exponent'),
              'the exponent is too large for the numbers',
            )
        },
      }
    },
  },
}

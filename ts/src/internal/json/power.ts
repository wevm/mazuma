/** @module The scale for powers in chart files. */
import * as Scale from '../../Scale.js'
import * as Reader from './reader.js'
import type { Registration } from './registry.js'

/** Names the scale for powers, with its exponent. */
export const power: Registration = {
  scales: {
    power(own): Scale.Scale {
      const plain = Scale.power(Reader.number(own, 'exponent', 0.01, 10))
      return {
        ...plain,
        fit(track, scene) {
          plain.fit(track, scene)
          const { bend, hi, lo } = track
          const length = bend(hi) - bend(lo)
          if (hi > lo && !(length > 0 && length < Infinity))
            throw new Reader.FileError({
              path: own.place('exponent'),
              reason: 'the exponent is too large for the numbers',
            })
        },
      }
    },
  },
}

/** @module The legend and the colors of names in chart files. */
import * as Legend from '../../Legend.js'
import * as Reader from './reader.js'
import type { Registration } from './registry.js'

const sides = {
  bottom: 'bottom',
  left: 'left',
  right: 'right',
  top: 'top',
} as const

/** Reads where the legend lies, and the order of its colors. */
export const legend = {
  needsFrame: ({ value: { legend } }: Reader.Reader) =>
    ['left', 'right', 'top'].some((side) => side === sideOf(legend)),
  chart: {
    keys: 'color_order legend',
    read(own: Reader.Reader) {
      const { color_order: names = [], legend } = own.value
      const fail = (reason: string) =>
        new Reader.FileError({ path: 'color_order', reason })
      if (!Array.isArray(names)) throw fail('expected a list')
      if (names.length > 1024) throw fail('expected 1024 names or fewer')
      if (names.some((name) => typeof name !== 'string'))
        throw fail('expected names')
      const places = 'expected top, right, bottom, left, or false'
      if (
        legend === null ||
        typeof legend === 'number' ||
        Array.isArray(legend)
      )
        throw new Reader.FileError({ path: 'legend', reason: places })
      const isPlain = legend === undefined || typeof legend === 'boolean'
      const inside =
        typeof legend === 'object'
          ? Reader.open(legend, 'legend', 'focus side')
          : own
      const key = typeof legend === 'object' ? 'side' : 'legend'
      const reason = inside === own ? places : undefined
      const side = isPlain
        ? undefined
        : Reader.choice(inside, key, sides, reason)
      const show = legend === false ? Legend.tint : Legend.ramp({ side })
      return {
        legend: names.length ? Legend.named(names as string[], show) : show,
      }
    },
  },
} satisfies Registration

/** Returns the side that a file names, before a check. */
function sideOf(legend: unknown): unknown {
  return typeof legend === 'object'
    ? (legend as { side?: unknown } | null)?.side
    : legend
}

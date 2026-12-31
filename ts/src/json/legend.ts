/** @module The legend and the colors of names in chart files. */
import { legend as part } from '../legend.js'
import { named } from '../named.js'
import { tint } from '../tint.js'
import * as Reader from './reader.js'
import type { Registration } from './registry.js'

const sides = { bottom: 'bottom', left: 'left', right: 'right', top: 'top' } as const

export const legend: Registration = {
  needsFrame: ({ value: { legend } }) =>
    ['left', 'right', 'top'].includes(sideOf(legend) as string),
  chart: {
    keys: 'color_order legend',
    read(own) {
      const { legend } = own.value
      const names = own.value['color_order'] ?? []
      if (!Array.isArray(names) || names.some((name) => typeof name !== 'string'))
        throw new Reader.FileError('color_order', 'expected a list of names')
      const isPlain = legend === undefined || typeof legend === 'boolean'
      const inside =
        typeof legend === 'object' ? Reader.open(legend, 'legend', 'side') : own
      const key = typeof legend === 'object' ? 'side' : 'legend'
      const side = isPlain ? undefined : Reader.choice(inside, key, sides)
      const show = legend === false ? tint : part({ side })
      return { legend: names.length ? named(names as string[], show) : show }
    },
  },
}

const sideOf = (legend: unknown) =>
  typeof legend === 'object' ? (legend as { side?: unknown } | null)?.side : legend

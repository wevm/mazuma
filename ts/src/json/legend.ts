/** @module The legend and the colors of names in chart files. */
import { named } from '../named.js'
import { ramp } from '../ramp.js'
import { tint } from '../tint.js'
import type { Legend } from '../internal/types.js'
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
      const fail = (reason: string) => new Reader.FileError('color_order', reason)
      if (!Array.isArray(names)) throw fail('expected a list')
      if (names.length > 1024) throw fail('expected 1024 names or fewer')
      if (names.some((name) => typeof name !== 'string')) throw fail('expected names')
      const places = 'expected top, right, bottom, left, or false'
      if (legend === null || typeof legend === 'number' || Array.isArray(legend))
        throw new Reader.FileError('legend', places)
      const isPlain = legend === undefined || typeof legend === 'boolean'
      const inside =
        typeof legend === 'object' ? Reader.open(legend, 'legend', 'side') : own
      const key = typeof legend === 'object' ? 'side' : 'legend'
      const reason = inside === own ? places : undefined
      const side = isPlain ? undefined : Reader.choice(inside, key, sides, reason)
      const show = legend === false ? tint : checked(ramp({ side }))
      return { legend: names.length ? named(names as string[], show) : show }
    },
  },
}

/** Refuses names beside the plot that need more height than the chart has. */
const checked = (legend: Legend): Legend => (scene) => {
  const draw = legend(scene)
  return draw && ((top) => {
    const { height, outside: { least = 0 } = {}, plot } = scene
    // A chart that is also too narrow names its width first.
    if (least && plot[2] >= 16 && least > height - top)
      throw new Reader.FileError('height', 'the chart is too low for its legend')
    draw(top)
  })
}

const sideOf = (legend: unknown) =>
  typeof legend === 'object' ? (legend as { side?: unknown } | null)?.side : legend

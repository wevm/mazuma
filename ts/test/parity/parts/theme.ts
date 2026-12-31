// Own themes: colors, fonts, sizes, and patterns.

import type { Random } from '../../fuzz/random.js'
import whole from '../../theme.json' with { type: 'json' }
import { type Generator, isRare, type Json, type Part } from '../values.js'
import { make as makeAreas } from './areas.js'
import { make as makeAxes } from './axes.js'
import { make as makeLook } from './look.js'
import { make as makeRules } from './rules.js'

/** Returns a part of an own theme, or all of it. */
export function toTheme(random: Random): Json {
  if (isRare(random, 3)) return whole
  const sections = Object.entries(whole as unknown as Json).filter(() =>
    isRare(random, 3),
  )
  return Object.fromEntries(
    sections.map(([name, section]) => {
      if (typeof section !== 'object' || isRare(random, 2))
        return [name, section]
      const keys = Object.entries(section as Json).filter(() =>
        isRare(random, 2),
      )
      return [name, Object.fromEntries(keys)]
    }),
  )
}

export const make: Generator = (random) => ({
  ...random.pick([makeAreas, makeAxes, makeLook, makeRules])(random),
  theme: toTheme(random),
})

export const part: Part = {
  cases: ['own-area', 'own-level', 'own-stacked', 'own-theme'],
  make,
}

// Labels on bars, lines, areas, and rules: their words, their place, and their
// paint.

import type { Random } from '../../fuzz/random.js'
import {
  formats,
  type Generator,
  isRare,
  type Json,
  type Part,
} from '../values.js'
import { make as makeAreas } from './areas.js'
import { make as makeAxes } from './axes.js'
import { make as makeGradients } from './gradients.js'
import { make as makeLook } from './look.js'
import { make as makeRules } from './rules.js'
import { make as makeStacks } from './stacks.js'
import { toTheme } from './theme.js'

const anchors = ['start', 'middle', 'end']
const positions = [
  'top',
  'bottom',
  'left',
  'right',
  'center',
  'inside_top',
  'inside_bottom',
  'inside_left',
  'inside_right',
  'inside_top_left',
  'inside_top_right',
  'inside_bottom_left',
  'inside_bottom_right',
]

/** Returns the place of words, in the names of a chart file. */
export function toPlace(random: Random): Json {
  const position = [
    random.pick([0, 12, -30, 400]),
    random.pick([0, 20.5, -4, 60]),
  ]
  return {
    ...(isRare(random, 3) && {
      background: random.pick([true, false, { opacity: 0.7 }, {}]),
    }),
    ...(isRare(random, 4) && { dx: random.pick([0, 6, -11.5, 300]) }),
    ...(isRare(random, 4) && { dy: random.pick([0, 9, -3.25, -200]) }),
    ...(isRare(random, 2) &&
      (isRare(random, 4)
        ? {
            position,
            ...(isRare(random, 2) && { anchor: random.pick(anchors) }),
          }
        : { position: random.pick(positions) })),
    ...(isRare(random, 5) && { rotate: random.pick([0, -45, 90, 12.5, 360]) }),
  }
}

/**
 * Returns a template with the names that each label knows, and with columns of
 * the data.
 */
export function toTemplate(random: Random, fields: readonly string[]): string {
  const names = ['value', 'name', 'category', 'percent', ...fields]
  const part = () => {
    const form = isRare(random, 3) ? `:${random.pick(formats)}` : ''
    return random.pick([
      `{${random.pick(names)}${form}}`,
      'a < "b"',
      ' ',
      '}',
      ': ',
    ])
  }
  return isRare(random, 6)
    ? ''
    : Array.from({ length: 1 + random.below(4) }, part).join('')
}

export const make: Generator = (random) => {
  const kinds = [
    makeAreas,
    makeAxes,
    makeGradients,
    makeLook,
    makeRules,
    makeStacks,
  ]
  const chart = random.pick(kinds)(random)
  const [row = {}] = chart['data'] as readonly Json[]
  const fields = Object.keys(row).filter((name) => name !== 'name')
  const marks = (chart['marks'] as readonly Json[]).map((mark) => {
    if (isRare(random, 4)) return mark
    const text = isRare(random, 2) && { text: toTemplate(random, fields) }
    const label = random.pick([
      () => true,
      () => toTemplate(random, fields),
      () => ({ ...toPlace(random), ...text }),
      () => ({ ...toPlace(random), ...text }),
    ])()
    return {
      ...mark,
      label,
      ...(isRare(random, 4) && { format: random.pick(formats) }),
    }
  })
  return {
    ...chart,
    marks,
    ...(isRare(random, 8) && { theme: toTheme(random) }),
  }
}

export const part: Part = { cases: ['labels', 'reversed'], make }

// Gradients over the mark, over the plot, and over the values of an axis, and
// own patterns.

import type { Random } from '../../fuzz/random.js'
import {
  type Generator,
  isRare,
  type Json,
  type Part,
  toColor,
} from '../values.js'
import { make as makeAreas } from './areas.js'
import { make as makeAxes } from './axes.js'
import { make as makeLook } from './look.js'
import { make as makeRules } from './rules.js'
import { toTheme } from './theme.js'

const colors = ['#0088FF', '#e5484d', '#30A46C', 'background', null]

/**
 * Returns stops in the order of their places. `toPlace` turns a share into a
 * place.
 */
function toStops(
  random: Random,
  toPlace: (share: number) => number,
): readonly unknown[] {
  const count = random.pick([2, 2, 2, 3, 4, 7])
  const places = Array.from({ length: count }, (_, i) =>
    isRare(random, 4) ? random.below(1001) / 1000 : i / (count - 1),
  )
  return places
    .sort((a, b) => a - b)
    .map((share) => {
      const stop = [
        toPlace(share),
        random.pick(colors),
        random.pick([1, 0, 0.35, 0.8, 0.123]),
      ]
      return stop.slice(0, 1 + random.below(3))
    })
}

const spaces = ['mark', 'plot', 'data']

/** Returns a gradient or a tile. `size` is the largest number of the data. */
export function toTexture(random: Random, size: number, own = spaces): Json {
  if (isRare(random, 6)) {
    const path = random.pick(['M0 0H4V4H0Z', 'm1,1 l3.5-2', 'M0 4Q2 1 4 4T8 4'])
    const line = isRare(random, 2) && { line: random.pick([0, 1, 2.5]) }
    return {
      pattern: {
        path,
        ...line,
        ...(isRare(random, 2) && { size: random.pick([2, 9.5]) }),
      },
    }
  }
  const space = random.pick(own)
  if (space === 'data') {
    const toValue = (share: number) =>
      Number(((share * 3 - 1.5) * size).toPrecision(12))
    return { gradient: { space, stops: toStops(random, toValue) } }
  }
  const angle = random.pick([
    0,
    45,
    90,
    -90,
    180,
    30,
    137.5,
    -360,
    random.below(721) - 360,
  ])
  return {
    gradient: {
      ...(isRare(random, 2) && { angle }),
      ...((space === 'plot' || isRare(random, 2)) && { space }),
      stops: toStops(random, (share) => share),
    },
  }
}

export const make: Generator = (random) => {
  const chart = random.pick([
    makeAreas,
    makeAreas,
    makeAxes,
    makeLook,
    makeRules,
  ])(random)
  const data = chart['data'] as readonly Json[]
  const cells = data.flatMap((row) =>
    Object.entries(row).filter(([name]) => name !== 'name'),
  )
  const values = cells
    .map(([, cell]) => cell)
    .filter((cell) => typeof cell === 'number')
  const size = Math.max(1e-6, ...values.map(Math.abs))
  const marks = (chart['marks'] as readonly Json[]).map((mark) => {
    if (typeof mark['fill'] === 'string' || isRare(random, 5)) return mark
    const color = random.pick([
      {},
      {},
      toColor(random),
      { series: random.below(9) },
    ])
    return { ...mark, fill: { ...color, ...toTexture(random, size) } }
  })
  return {
    ...chart,
    marks,
    ...(isRare(random, 8) && { theme: toTheme(random) }),
  }
}

export const part: Part = { cases: ['gradients', 'patterns'], make }

// The paint and the form of the marks.

import type { Random } from '../../fuzz/random.js'
import { type Generator, isRare, type Json, type Part } from '../values.js'
import { make as makeMixed } from './mixed.js'

const color = { color: '#AD5700', dark: '#FFB224' }

/** Returns the paint that every mark can have. */
export function toPaint(random: Random): Json {
  return {
    ...(isRare(random, 3) && { opacity: random.pick([0, 0.25, 0.6, 1]) }),
    ...(isRare(random, 4) && { fill_opacity: random.pick([0, 0.3, 1]) }),
    ...(isRare(random, 4) && { stroke: color }),
    ...(isRare(random, 4) && { stroke_width: random.pick([0, 0.5, 2, 5, 40]) }),
    ...(isRare(random, 5) && { dash: random.pick([true, false, [2, 6]]) }),
    ...(isRare(random, 6) && { ends: random.pick(['flat', 'round']) }),
    ...(isRare(random, 6) && { layer: random.pick([-1, 0, 1, 2.5]) }),
  }
}

/** Returns the form of bars. */
export function toForm(random: Random): Json {
  return {
    ...(isRare(random, 3) && { radius: random.pick([0, 3, 8, 100]) }),
    ...(isRare(random, 5) && { width: random.pick([0.05, 0.5, 1]) }),
    ...(isRare(random, 6) && { size: random.pick([1, 12, 60]) }),
    ...(isRare(random, 5) && { gap: random.pick([0, 1, 6, 50]) }),
    ...(isRare(random, 6) && { min_length: random.pick([1, 6]) }),
    ...(isRare(random, 8) && { background: true }),
  }
}

export const make: Generator = (random) => {
  const chart = makeMixed(random)
  const marks = (chart['marks'] as readonly Json[]).map((mark) => ({
    ...mark,
    ...toPaint(random),
    ...(mark['type'] === 'bar' && toForm(random)),
    ...(isRare(random, 8) &&
      !mark['fill'] && { fill: { series: random.below(12) } }),
    ...(isRare(random, 6) && { name: random.pick(['Sales', 'v', '']) }),
  }))
  const radius = random.pick([0, 6, { bar: 4 }, { card: 12, bar: 0 }])
  const colors = ['#3E63DD', color, '#12A594'].slice(0, 1 + random.below(3))
  return {
    ...chart,
    marks,
    ...(isRare(random, 5) && { radius }),
    ...(isRare(random, 5) && { colors }),
    ...(isRare(random, 5) && {
      color_order: random.pick([
        ['w', 'v'],
        ['Q1', 'x', 'v', 'Jan'],
      ]),
    }),
    ...(isRare(random, 5) && {
      legend: random.pick(['top', 'right', 'bottom', 'left', true]),
    }),
  }
}

export const part: Part = { cases: ['rounded'], make }

// Lines and areas with each curve, also over gaps and past the ends of an axis.

import { type Generator, isRare, type Json, type Part } from '../values.js'
import { make as makeAreas } from './areas.js'
import { make as makeLines } from './lines.js'

const curves = [
  'basis',
  'basis_closed',
  'basis_open',
  'bump_x',
  'bump_y',
  'cardinal',
  'linear',
  'linear_closed',
  'monotone',
  'natural',
  'step',
  'step_after',
  'step_before',
  { tension: 0.4, type: 'cardinal' },
  { tension: 1, type: 'cardinal' },
  { type: 'cardinal' },
]

export const make: Generator = (random) => {
  const chart = random.pick([makeAreas, makeLines])(random)
  const marks = (chart['marks'] as readonly Json[]).map((mark) => {
    if (mark['type'] === 'bar') return mark
    return {
      ...mark,
      curve: random.pick(curves),
      ...(isRare(random, 8) && { connect: true }),
    }
  })
  return { ...chart, marks }
}

export const part: Part = { make }

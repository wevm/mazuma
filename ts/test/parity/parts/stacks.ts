// Stacks with every offset, shared between marks, and bars beside each other.

import { type Generator, isRare, type Json, type Part } from '../values.js'
import { toAreas } from './areas.js'
import { make as makeMixed } from './mixed.js'

const offsets = ['center', 'percent', 'sign', 'wiggle', 'zero']

export const make: Generator = (random) => {
  const chart = isRare(random, 2)
    ? makeMixed(random)
    : toAreas(makeMixed(random), random)
  const name = random.pick([true, 'a'])
  // The marks of one stack add up in the same way.
  const offset = random.pick(offsets)
  const marks = (chart['marks'] as readonly Json[]).map((mark) => ({
    ...mark,
    ...(isRare(random, 2) && { stack: name }),
    ...(isRare(random, 6) && mark['type'] !== 'line' && { stack: false }),
    ...(!isRare(random, 3) && { offset }),
    ...(isRare(random, 6) &&
      mark['type'] === 'bar' && { group: random.pick(['v', 'name']) }),
  }))
  return { ...chart, marks }
}

export const part: Part = {
  cases: ['percent-area', 'stack-area', 'stream'],
  make,
}

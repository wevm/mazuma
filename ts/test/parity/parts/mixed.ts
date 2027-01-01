// Two or three marks on the same axes.

import {
  type Generator,
  isRare,
  type Json,
  type Part,
  toColor,
} from '../values.js'
import { make as makeBars } from './bars.js'
import { make as makeLines } from './lines.js'

export const make: Generator = (random) => {
  const {
    axes,
    data,
    marks: [first],
    ...frame
  } = random.pick([makeBars, makeLines])(random) as {
    axes?: Json | undefined
    data: readonly Json[]
    marks: readonly Json[]
  }
  const fields = Object.keys(data[0] ?? {}).filter(
    (key) => key !== 'name' && key !== 'kind',
  )
  const [base, along] = first!['y'] === 'name' ? ['y', 'x'] : ['x', 'y']
  const others = Array.from({ length: 1 + random.below(2) }, () => ({
    type: random.pick(['bar', 'line', 'line']),
    along,
    [base!]: 'name',
    [along!]: random.pick(fields),
    ...(isRare(random, 4) && { fill: toColor(random) }),
  }))
  return {
    ...frame,
    ...(axes && { axes }),
    data,
    marks: [{ ...first, along }, ...others],
  }
}

export const part: Part = { make }

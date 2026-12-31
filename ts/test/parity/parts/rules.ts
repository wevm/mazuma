// Rules across the plot, and segments between two values.

import {
  type Generator,
  isRare,
  type Json,
  type Part,
  toColor,
} from '../values.js'
import { toAreas } from './areas.js'
import { toPaint } from './look.js'
import { make as makeMixed } from './mixed.js'

export const make: Generator = (random) => {
  const chart = toAreas(makeMixed(random), random)
  const { data, marks } = chart as {
    data: readonly Json[]
    marks: readonly Json[]
  }
  const isLevel = marks[0]!['y'] === 'name'
  const [base, along] = isLevel ? ['y', 'x'] : ['x', 'y']
  const values = data
    .map((row) => row['v'])
    .filter((value) => typeof value === 'number')
  const size = Math.max(1e-6, ...values.map(Math.abs))
  const number = () =>
    Number((random.pick([0, 0.25, 0.5, 1.2, -0.4]) * size).toPrecision(12))
  const name = random.pick(data)['name']
  const isDate = typeof name === 'string' && /^\d{4}-\d\d-\d\d(T|$)/.test(name)
  const rules = Array.from({ length: 1 + random.below(2) }, (): Json => {
    const place = random.pick<Json>([
      { [along!]: number() },
      { [along!]: number() },
      {
        [base!]: 'name',
        [`${along}1`]: random.pick(['v', 0]),
        [`${along}2`]: number(),
      },
      // A name of the data, a date, or a number of an axis with numbers.
      typeof name === 'number'
        ? { [along!]: number() }
        : { [base!]: { value: `${name ?? ''}` } },
    ])
    return {
      type: 'rule',
      ...place,
      ...(isRare(random, 3) && {
        label: random.pick([true, 'Goal', 'A longer note']),
      }),
      ...(isRare(random, 4) && { cap: random.pick([0, 8]) }),
      ...(isRare(random, 4) && {
        align: random.pick(['start', 'middle', 'end']),
      }),
      ...(isRare(random, 4) && {
        fill: random.pick([toColor(random), { series: 1 }]),
      }),
      ...(isRare(random, 3) && toPaint(random)),
    }
  })
  // A date without the others would change what the axis holds.
  const hasName = rules.some((rule) => typeof rule[base!] === 'object')
  const isFine = isDate || typeof name !== 'string' || !hasName
  if (!isFine && data.every((row) => /^\d{4}-/.test(`${row['name']}`)))
    return chart
  return {
    ...chart,
    marks: isRare(random, 4) ? [...rules, ...marks] : [...marks, ...rules],
  }
}

export const part: Part = { cases: ['errors', 'signed', 'two-axes'], make }

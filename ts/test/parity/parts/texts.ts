// Words at the places of the data, alone and beside other marks.

import {
  formats,
  type Generator,
  isRare,
  type Json,
  type Part,
  toColor,
} from '../values.js'
import { toPlace } from './labels.js'
import { make as makeRules } from './rules.js'
import { toTheme } from './theme.js'

const notes = [
  'Launch',
  '',
  'A note that needs more than one line',
  'a < b & "c"',
  '日本語 text',
  null,
]

export const make: Generator = (random) => {
  const chart = makeRules(random)
  const marks = chart['marks'] as readonly Json[]
  const data = (chart['data'] as readonly Json[]).map((row) => ({
    ...row,
    note: random.pick(notes),
    size: random.pick([null, 0, 4.25, -1200]),
  }))
  const series = marks.find((mark) => mark['type'] !== 'rule')!
  const isLevel = series['y'] === 'name'
  const [base, along] = isLevel ? ['y', 'x'] : ['x', 'y']
  const values = data
    .map((row) => (row as Json)['v'])
    .filter((value) => typeof value === 'number')
  const number = () => random.pick([0, ...values.slice(0, 5)])
  const texts = Array.from({ length: 1 + random.below(2) }, (): Json => {
    const value = random.pick([
      { [along!]: 'v' },
      { [along!]: 'v' },
      { [along!]: number() },
      { [`${along}1`]: 0, [`${along}2`]: 'v' },
    ])
    return {
      type: 'text',
      along,
      [base!]: 'name',
      ...value,
      ...toPlace(random),
      ...(isRare(random, 2) && {
        text: random.pick([
          'note',
          'size',
          'name',
          7.5,
          { value: 'Peak' },
          { value: '' },
        ]),
      }),
      ...(isRare(random, 3) && {
        at: random.pick(['each', 'first', 'last', 'max', 'min']),
      }),
      ...(isRare(random, 3) && { max_width: random.pick([1, 40, 120, 900]) }),
      ...(isRare(random, 4) && { format: random.pick(formats) }),
      ...(isRare(random, 4) && {
        fill: random.pick([toColor(random), { series: 2 }]),
      }),
      ...(isRare(random, 8) && { layer: random.pick([-1, 2]) }),
    }
  })
  const all = random.pick([
    texts,
    [...texts, ...marks],
    ...Array.from({ length: 4 }, () => [...marks, ...texts]),
  ])
  return {
    ...chart,
    data,
    marks: all,
    ...(isRare(random, 8) && { theme: toTheme(random) }),
  }
}

export const part: Part = { cases: ['bars-text'], make }

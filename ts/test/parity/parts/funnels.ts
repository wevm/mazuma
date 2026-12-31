// Funnels with their words beside the stages, and on them.

import { type Generator, isRare, type Part } from '../values.js'
import { toLabel, toOptions, toRound, toRows } from './pies.js'

const places = [
  'bottom',
  'center',
  'end',
  'inside',
  'inside_bottom',
  'inside_bottom_left',
  'inside_bottom_right',
  'inside_left',
  'inside_right',
  'inside_top',
  'inside_top_left',
  'inside_top_right',
  'left',
  'outside',
  'right',
  'top',
]

export const make: Generator = (random) => ({
  ...toRound(random),
  data: toRows(random, random.pick([1, 2, 3, 4, 5, 8, 20])),
  marks: [
    {
      type: 'funnel',
      value: 'v',
      ...toOptions(random),
      ...(isRare(random, 3) && { names: 'name' }),
      ...(isRare(random, 6) && { fill: random.pick(['kind', 'name']) }),
      ...(isRare(random, 3) && { end: random.pick(['flat', 'point']) }),
      ...(isRare(random, 3) && { direction: random.pick(['down', 'up']) }),
      ...(isRare(random, 3) && { gap: random.pick([0, 4, 60]) }),
      ...(isRare(random, 4) && { width: random.pick([0.05, 0.5, 1]) }),
      ...(isRare(random, 2) && {
        label: isRare(random, 4)
          ? {
              position: random.pick([
                [12, 20],
                [-10, 4],
                [300, 5],
              ]),
              ...(isRare(random, 2) && {
                anchor: random.pick(['start', 'middle', 'end']),
              }),
            }
          : toLabel(random, places),
      }),
    },
  ],
})

export const part: Part = { cases: ['funnel', 'funnel-point'], make }

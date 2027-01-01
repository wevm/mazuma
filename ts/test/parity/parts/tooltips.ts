// The options of a tooltip on a chart of another part. The picture ignores
// them.

import { type Generator, isRare, type Json, type Part } from '../values.js'
import { make as makeAreas } from './areas.js'
import { make as makeBars } from './bars.js'
import { make as makeLines } from './lines.js'
import { make as makeMixed } from './mixed.js'
import { make as makeStacks } from './stacks.js'

const formats = ['$', '$,.2f', '.0%', '~s', '.1f', ',.0f']

export const make: Generator = (random) => {
  const others = [
    makeAreas,
    makeBars,
    makeLines,
    makeMixed,
    makeMixed,
    makeStacks,
  ]
  const chart = random.pick(others)(random)
  const isLevel = (chart['marks'] as readonly Json[]).some(
    ({ y }) => y === 'name',
  )
  // A mark on a second base axis has another place for the same row.
  const base = isLevel ? 'y2' : 'x2'
  const marks = (chart['marks'] as readonly Json[]).map((mark, i) => ({
    ...mark,
    ...(isRare(random, 4) && { format: random.pick(formats) }),
    ...(i > 0 &&
      mark['type'] !== 'rule' &&
      isRare(random, 3) && { axis: base }),
  }))
  const hasAxis = marks.some((mark) => 'axis' in mark && mark.axis === base)
  const axes = {
    ...(chart['axes'] as Json),
    ...(hasAxis && { [base]: { type: 'category' } }),
  }
  return {
    ...chart,
    ...(Object.keys(axes).length > 0 && { axes }),
    marks,
    tooltip: {
      ...(isRare(random, 3) && { mode: random.pick(['shared', 'mark']) }),
      ...(isRare(random, 3) && { order: random.pick(['name', 'value']) }),
      ...(isRare(random, 6) && {
        cursor: random.pick(['band', 'cross', 'rule', false]),
      }),
      ...(hasAxis &&
        isRare(random, 2) && {
          axis: random.pick([isLevel ? 'y' : 'x', base]),
        }),
    },
  }
}

export const part: Part = { make }

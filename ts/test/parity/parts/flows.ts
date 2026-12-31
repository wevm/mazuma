// Flows between nodes, by their names and by their places.

import {
  type Generator,
  isRare,
  type Json,
  type Part,
  sizeOf,
  toNumber,
  words,
} from '../values.js'
import { toLabel, toOptions, toRound } from './pies.js'

export const make: Generator = (random) => {
  const size = sizeOf(random)
  const count = random.pick([2, 3, 4, 6, 10, 24])
  const names = Array.from(
    { length: count },
    (_, i) => `${random.pick(words)}${i}`,
  )
  const isGraph = isRare(random, 3)
  // A link leads to a later node only, so there is no circle.
  const links = Array.from(
    { length: random.pick([1, 2, 5, 12, 40]) },
    (): Json => {
      const from = random.below(count - 1)
      const to = from + 1 + random.below(count - from - 1)
      const isPlace = isGraph && isRare(random, 2)
      return {
        source: isPlace ? from : names[from],
        target: isPlace ? to : names[to],
        value: isRare(random, 10) ? 0 : toNumber(random, size, 0),
      }
    },
  )
  return {
    ...toRound(random),
    data: isGraph ? { links, nodes: names.map((name) => ({ name })) } : links,
    marks: [
      {
        type: 'flow',
        ...toOptions(random),
        ...(isRare(random, 4) && { fill: 'name' }),
        ...(isRare(random, 3) && { align: random.pick(['justify', 'start']) }),
        ...(isRare(random, 3) && { node_width: random.pick([1, 24, 200]) }),
        ...(isRare(random, 3) && { node_gap: random.pick([0, 4, 40, 400]) }),
        ...(isRare(random, 3) && { curve: random.pick([0, 0.3, 1]) }),
        ...(isRare(random, 2) && {
          label: random.pick<unknown>([
            toLabel(random, ['outside', 'end'], ''),
            '{name}',
            { offset: 12 },
          ]),
        }),
      },
    ],
  }
}

export const part: Part = { cases: ['flow', 'flow-graph'], make }

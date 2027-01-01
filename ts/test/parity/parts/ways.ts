// Marks that grow up beside marks that grow to the right. A bar names each
// number of its base axis, and no other mark can measure values there, so these
// charts have none.

import {
  type Generator,
  isRare,
  type Json,
  type Part,
  sizeOf,
  toColor,
  toFrame,
  toNumber,
  toPlaces,
  toValueAxis,
} from '../values.js'
import { toOptions } from './axes.js'

export const make: Generator = (random) => {
  const count = 1 + random.below(12)
  const size = sizeOf(random)
  const places = toPlaces(random, count)
  const cell = () =>
    isRare(random, 20) ? null : toNumber(random, size, random.below(3) - 1)
  const data = places.map((a): Json => ({ a, b: cell(), c: cell() }))
  const way = () => random.pick(['x', 'y'])
  const marks = Array.from({ length: 2 + random.below(2) }, (): Json => {
    const type = random.pick(['area', 'line', 'line', 'dot'])
    const field = () => random.pick(['a', 'b', 'c'])
    return {
      type,
      x: field(),
      y: field(),
      along: way(),
      ...(isRare(random, 4) && { label: true }),
      ...(isRare(random, 6) &&
        type !== 'dot' && { stack: random.below(2) > 0 }),
      ...(isRare(random, 6) && { layer: random.below(3) }),
      ...(isRare(random, 6) && { fill: toColor(random) }),
      ...(isRare(random, 8) && {
        axis: [random.pick(['x', 'x2']), random.pick(['y', 'y2'])],
      }),
    }
  })
  const used = marks.flatMap(
    ({ axis }) => (axis as readonly string[] | undefined) ?? ['x', 'y'],
  )
  const names = [...new Set(used)].filter(
    (name) => name[1] || isRare(random, 3),
  )
  const axes = names.map((name) => [
    name,
    {
      ...toValueAxis(random, size),
      ...toOptions(random, name.startsWith('x')),
    },
  ])
  return {
    ...toFrame(random),
    ...(names[0] && { axes: Object.fromEntries(axes) }),
    data,
    marks,
  }
}

export const part: Part = { make }

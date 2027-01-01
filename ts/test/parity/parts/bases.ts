// Marks on two base axes. Their positions differ, some lie below zero, and some
// rows have no value.

import { isRare, type Json, type Part } from '../values.js'

const numbers = [0, -1, -3.5, 2, 7, -40, 100, 1.25, -0.5, 3e9, 12]

export const part: Part = {
  make(random) {
    // The first row has each number, because a column without one has no kind.
    const data = Array.from({ length: 1 + random.below(5) }, (_, i) => {
      const number = () =>
        i && isRare(random, 6) ? null : random.pick(numbers)
      return {
        k: random.pick(['Mon', 'Tue', 'a', null, `b${i}`]),
        p: number(),
        q: number(),
        v: number(),
        w: number(),
      }
    })
    const isLevel = isRare(random, 3)
    const [usual, second] = isLevel ? ['y', 'y2'] : ['x', 'x2']
    const marks = Array.from({ length: 1 + random.below(3) }, (): Json => {
      const base = random.pick(['k', 'p', 'q'])
      const value = random.pick(['v', 'w', 'q'])
      return {
        type: random.pick(['area', 'bar', 'line', 'line']),
        ...(isLevel
          ? { along: 'x', x: value, y: base }
          : { x: base, y: value }),
        ...(isRare(random, 2) && { axis: second }),
      }
    })
    const axes = [usual, second].flatMap((name) => {
      const own = marks.filter(({ axis = usual }) => axis === name)
      if (!own[0] || (name === usual && !isRare(random, 3))) return []
      const hasNames = own.some((mark) => mark[isLevel ? 'y' : 'x'] === 'k')
      const type = hasNames
        ? 'category'
        : random.pick(['category', 'linear', 'time'])
      return [[name, isRare(random, 2) ? { type } : {}]]
    })
    return {
      axes: Object.fromEntries(axes),
      data,
      marks,
      ...(isRare(random, 2) && { title: 'Visits' }),
      ...(isRare(random, 2) && {
        summary: random.pick(['average', 'last', 'total']),
      }),
    }
  },
}

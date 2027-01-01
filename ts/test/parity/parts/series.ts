// Marks with rows of their own, with equal names, and with layers between two
// others.

import {
  type Generator,
  isRare,
  type Json,
  type Part,
  toColor,
} from '../values.js'
import { make as makeMixed } from './mixed.js'

export const make: Generator = (random) => {
  const { data, marks, ...frame } = makeMixed(random) as {
    data: readonly Json[]
    marks: readonly Json[]
  }
  const kinds = [...new Set(data.map((row) => row['kind']))].filter(
    (kind) => kind !== undefined,
  )
  /**
   * Returns a part of the rows. Each mark needs one row or more to know what
   * its fields hold.
   */
  const toRows = () => {
    const rows = data.filter(() => !isRare(random, 3))
    const isKnown = rows.some(
      (row) => typeof row['v'] === 'number' && row['name'] !== null,
    )
    return isKnown ? rows : data
  }
  const others = marks.map((mark) => ({
    ...mark,
    ...(isRare(random, 2) && { data: toRows() }),
    ...(isRare(random, 3) &&
      !mark['fill'] && { name: random.pick([...kinds, 'v', 'w', 'Sales']) }),
    ...(isRare(random, 5) &&
      mark['fill'] !== 'kind' && { fill: toColor(random) }),
    ...(isRare(random, 3) && { layer: random.pick([-1, -0.25, 0.5, 0.75, 1]) }),
  }))
  return { ...frame, data, marks: others }
}

export const part: Part = { make }

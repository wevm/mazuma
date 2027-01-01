// Treemaps and sunbursts, with a branch that fills the plot.

import type { Random } from '../../fuzz/random.js'
import {
  type Generator,
  isRare,
  type Json,
  type Part,
  sizeOf,
  toNumber,
  words,
} from '../values.js'
import { toCircle, toOptions, toRound } from './pies.js'

type Node = { children?: Node[] | undefined; [key: string]: unknown }

/** Returns nested data, and every node of it with its way from the root. */
function toTree(random: Random) {
  const size = sizeOf(random)
  const make = (i: number): Node => ({
    name: isRare(random, 12)
      ? random.pick(['', null, 2026])
      : `${random.pick(words)} ${i}`,
    ...(!isRare(random, 12) && {
      value: isRare(random, 12) ? 0 : toNumber(random, size, 0),
    }),
    ...(isRare(random, 3) && { kind: random.pick(words.slice(0, 5)) }),
  })
  const root = make(0)
  const all: { readonly node: Node; readonly way: readonly number[] }[] = [
    { node: root, way: [] },
  ]
  const count = random.pick([1, 2, 4, 8, 20, 60])
  for (let i = 1; i < count; i++) {
    // Most nodes lie near the root.
    const parent = all[random.below(random.pick([1, 4, all.length]))] ?? all[0]!
    const node = make(i)
    const list = (parent.node.children ??= [])
    all.push({ node, way: [...parent.way, list.length] })
    list.push(node)
  }
  return { all, root }
}

export const make: Generator = (random) => {
  const { all, root } = toTree(random)
  const isSunburst = isRare(random, 2)
  const { inner, outer, ...circle } = toCircle(random)
  const branches = all.filter(({ node }) => node.children)
  const mark: Json = {
    type: 'tree',
    ...toOptions(random),
    ...(isSunburst && { layout: 'sunburst', ...circle }),
    ...(isSunburst && inner !== undefined && { inner }),
    ...(isSunburst && inner === undefined && outer !== undefined && { outer }),
    ...(isRare(random, 5) && { fill: 'kind' }),
    ...(isRare(random, 4) && { depth: 1 + random.below(4) }),
    ...(isRare(random, 4) && { gap: random.pick([0, 1, 6, 40]) }),
    ...(isRare(random, 4) && { padding: random.pick([0, 3, 12]) }),
    ...(isRare(random, 5) && { aspect: random.pick([0.4, 1, 3]) }),
    ...(isRare(random, 4) && { header: random.pick([true, false]) }),
    ...(isRare(random, 4) && { sort: random.pick([true, false]) }),
    ...(isRare(random, 3) && { drill: true }),
    ...(isRare(random, 3) &&
      branches[0] && { root: random.pick(branches).way }),
    ...(isRare(random, 3) && {
      label: random.pick([
        true,
        false,
        '{name}',
        '{name} {percent}',
        '{value}',
        { dx: 4, dy: 3 },
      ]),
    }),
  }
  return {
    ...toRound(random),
    data: isRare(random, 3)
      ? [...(root.children ?? []), { name: 'x', value: 4 }]
      : root,
    marks: [mark],
  }
}

export const part: Part = {
  cases: ['sunburst', 'treemap', 'treemap-flat', 'treemap-open'],
  make,
}

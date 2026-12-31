// Cells: grids with names, dates, and numbers, and areas between two places.

import type { Random } from '../../fuzz/random.js'
import {
  type Generator,
  isRare,
  type Json,
  type Part,
  sizeOf,
  toColor,
  toFrame,
  toNames,
  toNumber,
  toPlaces,
  toTimes,
  words,
} from '../values.js'
import { toSurroundings, toWords } from './dots.js'
import { toPaint } from './look.js'
import { make as makeRules } from './rules.js'

/** Returns a grid. Some of its cells are absent, and some have no number. */
function makeGrid(random: Random): Json {
  const size = sizeOf(random)
  const sign = random.pick([0, 0, 30, 100])
  const [xs, ys] = [12, 7].map((most) => {
    const own = random.pick([toNames, toNames, toNames, toPlaces, toTimes])
    return own(random, 1 + random.below(isRare(random, 5) ? most * 4 : most))
  }) as [readonly unknown[], readonly unknown[]]
  const data = xs.flatMap((x) =>
    ys
      .filter((_, i) => !i || !isRare(random, 12))
      .map((y) => ({
        a: x,
        b: y,
        kind: random.pick(words.slice(0, 8)),
        n: isRare(random, 12) ? null : toNumber(random, size, sign),
      })),
  )
  const isEven = (own: readonly unknown[]) =>
    own.every((item) => typeof item === 'number')
  const axes = Object.fromEntries(
    [['x', xs] as const, ['y', ys] as const]
      .filter(([, own]) => isEven(own) && isRare(random, 2))
      .map(([name, own]) => {
        const isAbove = own.every((item) => (item as number) > 0)
        return [
          name,
          {
            type: random.pick(['linear', 'linear', isAbove ? 'log' : 'power']),
          },
        ]
      }),
  )
  const cell = (): Json => ({
    type: 'cell',
    x: 'a',
    y: 'b',
    ...(!isRare(random, 6) && {
      fill: random.pick<unknown>([
        'n',
        'n',
        'n',
        'kind',
        toColor(random),
        { series: 7 },
        {
          gradient: {
            stops: [
              [0, '#E5484D'],
              [1, null, 0.2],
            ],
          },
        },
      ]),
    }),
    ...(isRare(random, 6) && { name: random.pick(['Calls', 'n']) }),
    ...(isRare(random, 6) && { along: random.pick(['x', 'y']) }),
    ...(isRare(random, 2) && toPaint(random)),
    ...(isRare(random, 3) && toWords(random, ['n', 'kind'])),
  })
  const dots = {
    type: 'dot',
    x: 'a',
    y: 'b',
    size: random.pick<unknown>([6, 'n']),
  }
  return {
    ...toFrame(random),
    axes,
    data,
    marks: [
      cell(),
      ...(isRare(random, 6) ? [random.pick([cell(), dots])] : []),
    ],
  }
}

/** Returns areas between two places, behind or above other marks. */
function makeAreas(random: Random): Json {
  const chart = makeRules(random)
  const { data, marks } = chart as {
    data: readonly Json[]
    marks: readonly Json[]
  }
  const isLevel = marks.some((mark) => mark['y'] === 'name')
  const [base, along] = isLevel ? ['y', 'x'] : ['x', 'y']
  const values = data
    .map((row) => row['v'])
    .filter((value) => typeof value === 'number')
  const size = Math.max(1e-6, ...values.map(Math.abs))
  const number = () =>
    Number((random.pick([0, 0.25, 0.5, 1.2, -0.4]) * size).toPrecision(12))
  const place = () => {
    const name = random.pick(data)['name']
    return typeof name === 'number' ? name : { value: `${name ?? ''}` }
  }
  // A date without the others would change what the axis holds.
  const isFixed =
    (data.every((row) => typeof row['name'] === 'string') &&
      !data.some((row) => /^\d{4}-/.test(`${row['name']}`))) ||
    (data.length > 1 &&
      data.every((row) => /^\d{4}-\d\d-\d\d(T|$)/.test(`${row['name']}`)))
  const cells = Array.from({ length: 1 + random.below(2) }, (): Json => ({
    type: 'cell',
    ...random.pick<() => Json>([
      () => ({ [`${along}1`]: number(), [`${along}2`]: number() }),
      () => ({
        [base!]: 'name',
        [`${along}1`]: random.pick(['v', 0]),
        [`${along}2`]: number(),
      }),
      () =>
        isFixed
          ? { [`${base}1`]: place(), [`${base}2`]: place() }
          : { [along!]: number() },
      () => (isFixed ? { [base!]: place() } : { [base!]: 'name' }),
      () => ({ [`${base}1`]: 'name', [`${base}2`]: 'name' }),
    ])(),
    ...(isRare(random, 4) && {
      fill: random.pick<unknown>(['v', toColor(random), { series: 1 }]),
    }),
    ...(isRare(random, 3) && toPaint(random)),
    ...(isRare(random, 4) && toWords(random, ['v'])),
  }))
  return {
    ...chart,
    marks: isRare(random, 2) ? [...cells, ...marks] : [...marks, ...cells],
  }
}

export const make: Generator = (random) => {
  const chart = random.pick([makeGrid, makeGrid, makeAreas])(random)
  return { ...chart, ...toSurroundings(random, chart) }
}

export const part: Part = {
  cases: ['heatmap', 'own-heatmap', 'own-reference', 'positions', 'reference'],
  make,
}

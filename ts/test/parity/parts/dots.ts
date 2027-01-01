// Dots alone, on every kind of axis, and beside other marks.

import type { Random } from '../../fuzz/random.js'
import {
  formats,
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
  toValueAxis,
  words,
} from '../values.js'
import { toOptions } from './axes.js'
import { toPlace, toTemplate } from './labels.js'
import { toPaint } from './look.js'
import { make as makeRules } from './rules.js'
import { toTheme } from './theme.js'

const shapes = [
  'circle',
  'cross',
  'diamond',
  'square',
  'star',
  'triangle',
  'wye',
]

/** Returns what a chart with cells or with dots can have around its marks. */
export function toSurroundings(random: Random, chart: Json): Json {
  const own = chart['axes'] as Readonly<Record<string, Json>> | undefined
  const names = ['x', 'y'].filter(() => isRare(random, 3))
  const axes = names.map((name) => [
    name,
    { ...own?.[name], ...toOptions(random, name < 'y') },
  ])
  return {
    ...(axes.length > 0 && { axes: { ...own, ...Object.fromEntries(axes) } }),
    ...(isRare(random, 4) && { theme: toTheme(random) }),
    ...(isRare(random, 6) && {
      colors: ['#3E63DD', '#AD5700', '#12A594'].slice(random.below(3)),
    }),
    ...(isRare(random, 6) && {
      color_order: random.pick([
        ['Q1', 'Jan'],
        ['v', 'w', 'x'],
      ]),
    }),
    ...(isRare(random, 4) && {
      legend: random.pick(['top', 'right', 'bottom', 'left', false]),
    }),
  }
}

/** Returns the words of a mark. `fields` are columns of the data. */
export function toWords(random: Random, fields: readonly string[]): Json {
  const text = isRare(random, 2) && { text: toTemplate(random, fields) }
  return {
    label: random.pick([
      true,
      toTemplate(random, fields),
      { ...toPlace(random), ...text },
    ]),
    ...(isRare(random, 4) && { format: random.pick(formats) }),
  }
}

/**
 * Returns the size, the shape, and the color of dots. `fields` can hold a
 * number for each row.
 */
function toDot(random: Random, fields: readonly string[], kind?: string): Json {
  const fill = random.pick<unknown>([
    toColor(random),
    { series: random.below(12) },
    random.pick(fields),
    kind ?? fields[0],
    { pattern: 'dots' },
  ])
  return {
    ...(isRare(random, 2) && {
      size: random.pick<unknown>([0.5, 4.9, 5, 12, 33.3, random.pick(fields)]),
    }),
    ...(isRare(random, 4) && {
      size_range: random.pick([
        [0, 9],
        [4, 4],
        [10, 60.5],
      ]),
    }),
    ...(isRare(random, 2) && { symbol: random.pick(shapes) }),
    ...(isRare(random, 2) && { fill }),
    ...(isRare(random, 6) && { name: random.pick(['Votes', 'v', '']) }),
    ...(isRare(random, 2) && toPaint(random)),
    ...(isRare(random, 4) && toWords(random, fields)),
  }
}

/**
 * Returns dots without other marks. Both axes can hold numbers, names, or
 * dates.
 */
function makeAlone(random: Random): Json {
  const count = random.pick([1, 2, 3, 8, 20, 60, 200])
  const size = sizeOf(random)
  const sign = random.pick([0, 0, 30, 100])
  const cell = () => (isRare(random, 25) ? null : toNumber(random, size, sign))
  const numbers = () => Array.from({ length: count }, cell)
  const [xs, ys] = [0, 1].map(() =>
    random.pick([numbers, numbers, toNames, toPlaces, toTimes])(random, count),
  ) as [readonly unknown[], readonly unknown[]]
  const data = Array.from({ length: count }, (_, i) => ({
    a: xs[i],
    b: ys[i],
    c: cell(),
    kind: random.pick(words.slice(0, 8)),
    n: cell(),
  }))
  const isList = [ys, xs].some((own) =>
    own.every((item) => typeof item === 'number'),
  )
  const place =
    isList && isRare(random, 5)
      ? random.pick([
          { x: 'a', y: ['c', 'n'] },
          { x: ['c', 'n'], y: 'b' },
          { x: ['a'], y: ['b'] },
        ])
      : { x: 'a', y: 'b' }
  const mark = () => ({
    type: 'dot',
    ...place,
    ...toDot(random, ['c', 'n'], 'kind'),
  })
  const along = isRare(random, 6) && { along: random.pick(['x', 'y']) }
  const own = isRare(random, 6) && { data: data.slice(0, 1 + random.below(4)) }
  const isMeasured = ys.every(
    (item) => item === null || typeof item === 'number',
  )
  return {
    ...toFrame(random),
    ...(isMeasured &&
      isRare(random, 3) && { axes: { y: toValueAxis(random, size) } }),
    data,
    marks: [
      { ...mark(), ...along },
      ...(isRare(random, 3) ? [{ ...mark(), ...own }] : []),
    ],
  }
}

/** Returns dots before or after bars, lines, areas, and rules. */
function makeBeside(random: Random): Json {
  const chart = makeRules(random)
  const { data, marks } = chart as {
    data: readonly Json[]
    marks: readonly Json[]
  }
  const isLevel = marks.some((mark) => mark['y'] === 'name')
  const [base, along] = isLevel ? ['y', 'x'] : ['x', 'y']
  const fields = Object.keys(data[0] ?? {}).filter(
    (key) => key !== 'name' && key !== 'kind',
  )
  if (!fields[0]) return chart
  const isSplit = data[0] && 'kind' in data[0]
  const dots = Array.from({ length: 1 + random.below(2) }, (): Json => ({
    type: 'dot',
    along,
    [base!]: 'name',
    [along!]: isRare(random, 8) ? 1 : random.pick(fields),
    ...toDot(random, fields, isSplit ? 'kind' : undefined),
  }))
  return {
    ...chart,
    marks: isRare(random, 3) ? [...dots, ...marks] : [...marks, ...dots],
  }
}

export const make: Generator = (random) => {
  const chart = random.pick([makeAlone, makeAlone, makeBeside])(random)
  return { ...chart, ...toSurroundings(random, chart) }
}

export const part: Part = {
  cases: ['before-after', 'lollipop', 'paint', 'scatter', 'symbols'],
  make,
}

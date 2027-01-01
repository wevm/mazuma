// Pies, rings, and gauges, with needles and with words in the middle.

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
  words,
} from '../values.js'
import { toTexture as toAny } from './gradients.js'
import { toPaint } from './look.js'
import { toTheme } from './theme.js'

/** Returns rows with a name, with numbers from 0 on, and with a kind. */
export function toRows(random: Random, count: number): readonly Json[] {
  const size = sizeOf(random)
  const number = () =>
    isRare(random, 12) ? random.pick([0, null]) : toNumber(random, size, 0)
  return toNames(random, count).map((name) => ({
    name,
    v: number(),
    w: number(),
    share: random.below(9) / 8,
    kind: random.pick(words.slice(0, 5)),
  }))
}

/** Returns a part of a circle. */
export function toCircle(random: Random): Json {
  const start = random.pick([
    180,
    0,
    90,
    225,
    -90,
    30,
    12.5,
    360,
    random.below(7200) / 10 - 360,
  ])
  const sweep = random.pick([
    180,
    360,
    270,
    90,
    300,
    45,
    1,
    359.995,
    20 + random.below(3400) / 10,
  ])
  const inner = random.pick([
    0,
    0.25,
    0.5,
    0.6,
    0.62,
    0.8,
    random.below(95) / 100,
  ])
  const end = start + (isRare(random, 2) ? sweep : -sweep)
  return {
    // A sum can pass the whole circle by the last bit.
    ...(isRare(random, 3) && Math.abs(end - start) <= 360 && { start, end }),
    ...(isRare(random, 12) && { start }),
    ...(isRare(random, 2) && { inner }),
    ...(isRare(random, 5) && { outer: random.pick([1, 0.98, 1.2]) }),
    ...(isRare(random, 8) && {
      center: random.pick([
        [0.5, 0.5],
        [0.5, 1],
        [0.3, 0.6],
      ]),
    }),
  }
}

/** Returns the options that every chart without straight axes has. */
export function toRound(random: Random): Json {
  return {
    ...toFrame(random),
    ...(isRare(random, 5) && {
      legend: random.pick(['top', 'right', 'bottom', 'left', true, false]),
    }),
    ...(isRare(random, 4) && { theme: toTheme(random) }),
    ...(isRare(random, 6) && {
      radius: random.pick([0, 6, { bar: 4 }, { card: 12, bar: 0 }]),
    }),
    ...(isRare(random, 8) && {
      color_order: random.pick([
        ['Q1', 'x', 'Jan'],
        ['v', 'w'],
      ]),
    }),
    ...(isRare(random, 10) && {
      margin: random.pick([
        20,
        { top: 40, left: 10 },
        { bottom: 30, right: 60, top: 5 },
      ]),
    }),
  }
}

/** Returns the words of a round mark, at one of its places. */
export function toLabel(
  random: Random,
  places: readonly string[],
  field = '{w}',
): unknown {
  const text = random.pick([
    '{name}',
    '{name} {percent}',
    '{value}',
    '{name}: {value:,.1f}',
    '{percent:.1%}',
    'Fixed',
    '',
    `{category} ${field}`,
  ])
  return random.pick<unknown>([
    true,
    false,
    text,
    {
      ...(isRare(random, 2) && { text }),
      ...(isRare(random, 2) && { position: random.pick(places) }),
      ...(isRare(random, 4) && { offset: random.pick([0, 6, 30]) }),
      ...(isRare(random, 5) && { dx: random.pick([-8, 12]) }),
      ...(isRare(random, 5) && { dy: random.pick([-8, 12]) }),
    },
  ])
}

/**
 * Returns a gradient or a tile. No axis has values for the colors of a
 * gradient.
 */
export const toTexture = (random: Random): Json =>
  toAny(random, 1, ['mark', 'plot'])

/** Returns the paint of a round mark. */
export function toOptions(random: Random): Json {
  return {
    ...(isRare(random, 4) && { format: random.pick(formats) }),
    ...(isRare(random, 6) && {
      fill: random.pick([toColor(random), { series: random.below(9) }]),
    }),
    ...(isRare(random, 8) && { name: random.pick(['Fees', 'v', '']) }),
    ...(isRare(random, 4) && toPaint(random)),
    ...(isRare(random, 8) && {
      fill: { ...toColor(random), ...toTexture(random) },
    }),
  }
}

const toArc = (random: Random): Json => ({
  type: 'arc',
  value: random.pick(['v', 'v', 'w']),
  ...toCircle(random),
  ...toOptions(random),
  ...(isRare(random, 3) && { names: 'name' }),
  ...(isRare(random, 8) && { fill: 'kind' }),
  ...(isRare(random, 4) && { gap: random.pick([0, 1, 2, 6, 90]) }),
  ...(isRare(random, 4) && { radius: random.pick([0, 2, 8, 40]) }),
  ...(isRare(random, 4) && { sort: random.pick([true, false]) }),
  ...(isRare(random, 8) && { weight: 'w' }),
  ...(isRare(random, 10) && { outer: 'share' }),
  ...(isRare(random, 2) && {
    label: toLabel(random, [
      'outside',
      'inside',
      'center',
      'end',
      'inside_start',
      'left',
    ]),
  }),
})

const toNeedle = (
  random: Random,
  { center, end, start }: Json,
  hasSum: boolean,
): Json => ({
  type: 'needle',
  value: random.pick([0, 0.5, 1, 12, 79, 5e4]),
  ...(start !== undefined && { start }),
  ...(end !== undefined && { end }),
  ...(center !== undefined && { center }),
  // Without a domain, the needle needs a pie with values.
  ...((isRare(random, 3) || !hasSum) && {
    domain: random.pick([
      [0, 1],
      [-10, 100],
    ]),
  }),
  ...(isRare(random, 4) && { outer: random.pick([0.5, 1]) }),
  ...(isRare(random, 4) && { fill: toColor(random) }),
  ...(isRare(random, 6) && { layer: random.pick([-1, 1]) }),
})

export const make: Generator = (random) => {
  const count = random.pick([1, 2, 3, 4, 5, 6, 8, 12, 25, 60])
  const own = toArc(random)
  const marks: Json[] = [own]
  if (isRare(random, 6))
    marks.push({
      ...toArc(random),
      ...(isRare(random, 2) && { data: toRows(random, 1 + random.below(6)) }),
    })
  const data = toRows(random, count)
  const hasSum = data.some(({ v, w }) => Boolean(v) && Boolean(w))
  if (isRare(random, 5)) marks.push(toNeedle(random, own, hasSum))
  if (isRare(random, 6))
    marks.push({
      type: 'text',
      text: { value: random.pick(words) },
      ...(isRare(random, 2) && { dx: 4, dy: -20 }),
      ...(isRare(random, 3) && { fill: toColor(random) }),
    })
  return { ...toRound(random), data, marks }
}

export const part: Part = {
  cases: [
    'donut',
    'gauge',
    'own-donut',
    'pie',
    'pie-crowded',
    'pie-legend',
    'pie-rings',
  ],
  make,
}

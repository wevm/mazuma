// The names, the numbers, and the options that the random charts of every part
// share.

import type { Random } from '../fuzz/random.js'

export type Json = { readonly [key: string]: unknown }

/** Makes one chart of a kind. */
export type Generator = (random: Random) => Json

/** What a part of the library adds to the comparison. */
export type Part = {
  /**
   * The shared charts of `test/charts.json` that this part draws, with the
   * parts before it.
   */
  readonly cases?: readonly string[] | undefined
  readonly make: Generator
}

export const words = [
  'Jan',
  'Feb',
  'March',
  'Q1',
  'Q2',
  'North America',
  'Middle East and Africa',
  'Zürich',
  '日本語',
  'a < b & "c"',
  'Crème brûlée',
  'x',
  'WWWWWWWWWWWW',
  'iiii',
  '👩‍👩‍👧 family',
  '2026',
  'Москва',
  ' ',
  '',
  'A name that is far too long for the space below one bar',
  '2026-12-30',
  '2026-13-01',
  'tab\there',
  '…',
]

/** Returns true for one of `count` calls. */
export const isRare = (random: Random, count: number): boolean =>
  random.below(count) === 0

/** Returns a number that a real chart could hold. */
export function toNumber(random: Random, size: number, sign: number): number {
  const share = random.below(1_000_001) / 1_000_000
  const value = random.pick([
    () => share * size,
    () => Math.round(share * size),
    () => Math.round(share * size * 100) / 100,
    () => random.below(20) * size,
    () => (random.below(5) * size) / 4,
  ])()
  // The core reads 15 digits of a number, and JavaScript reads all of them.
  return Number((random.below(100) < sign ? -value : value).toPrecision(15))
}

/**
 * Returns a scale for the numbers of a chart. Most charts have a common one.
 */
export const sizeOf = (random: Random): number =>
  isRare(random, 12)
    ? random.pick([1e-7, 1e-5, 1e-3, 1e10, 1e12, 1e13, 1e15, 1e17])
    : random.pick([0.1, 1, 10, 100, 1000, 5e4, 1e6, 3e8])

export const formats = [
  '$',
  '$,.2f',
  '.0%',
  '~s',
  '$~s',
  ',',
  '.1f',
  '.3f',
  ',.0f',
  '.1%',
  '$.2s',
  '',
  'f',
  '%',
  '.9f',
]

/**
 * Returns a color. Some of them share their dark form with a color of the
 * theme.
 */
export const toColor = (random: Random): Json =>
  random.pick([
    { color: '#30A46C', dark: '#3dd68c' },
    { color: '#0088FF' },
    { color: '#112233', dark: '#0091FF' },
    { color: '#FFFFFF', dark: '#FFFFFF' },
  ])

/** Returns the names on the base axis. */
export function toNames(random: Random, count: number): readonly unknown[] {
  const kind = random.below(6)
  return Array.from({ length: count }, (_, i) => {
    if (kind === 0) return 2000 + i
    if (kind === 1) return `${random.pick(words)} ${i}`
    if (kind === 2) return random.pick(words)
    if (kind === 3 && isRare(random, 9))
      return random.pick([null, true, 1.005, -0, 12345.678])
    if (kind === 3) return `n${i}`
    return `${words[i % 12]}${i >= 12 ? i : ''}`
  })
}

const widths = [60, 100, 180, 260, 320, 342, 480, 777, 1200, 4096]

/** Returns the options that every chart can have. */
export function toFrame(random: Random): Json {
  const text = () =>
    random.pick([...words, 'Revenue by Region', 'W'.repeat(80)])
  return {
    ...(isRare(random, 2) && { title: text() }),
    ...(isRare(random, 3) && { subtitle: text() }),
    ...(isRare(random, 3) && {
      summary: random.pick(['average', 'last', 'total']),
    }),
    ...(isRare(random, 3) && { width: random.pick(widths) }),
    ...(isRare(random, 4) && {
      height: random.pick([60, 100, 150, 240, 333, 500, 1000]),
    }),
    ...(isRare(random, 5) && { legend: random.pick([true, false]) }),
  }
}

/** Returns the options of an axis with numbers. */
export function toValueAxis(random: Random, size: number, isRich = true): Json {
  const lo = -random.below(3) * size * 0.4
  return {
    ...(isRich && isRare(random, 2) && { format: random.pick(formats) }),
    ...(isRare(random, 6) && { grid: random.pick([true, false]) }),
    ...(isRare(random, 8) && { hidden: random.pick([true, false]) }),
    ...(isRare(random, 6) && { ticks: 1 + random.below(10) }),
    ...(isRare(random, 6) && {
      domain: [
        random.pick([Number(lo.toPrecision(15)), null, 0]),
        random.pick([
          Number((size * (0.3 + random.below(20) / 10)).toPrecision(15)),
          null,
        ]),
      ],
    }),
  }
}

export const day = 864e5

/** Returns dates or moments at equal and at unequal distances. */
export function toTimes(random: Random, count: number): readonly string[] {
  const step = random.pick([
    1e3,
    6e4,
    9e5,
    36e5,
    108e5,
    day,
    day,
    day,
    7 * day,
    30.4 * day,
    365.25 * day,
  ])
  let at = Date.UTC(
    1990 + random.below(60),
    random.below(12),
    1 + random.below(28),
  )
  const isEven = !isRare(random, 4)
  return Array.from({ length: count }, () => {
    const text = new Date(at).toISOString()
    at += step * (isEven ? 1 : random.below(4))
    return step >= day ? text.slice(0, 10) : text.replace('.000', '')
  })
}

/** Returns numbers for a base axis, such as years. */
export function toPlaces(random: Random, count: number): readonly number[] {
  const step = random.pick([1, 1, 0.5, 5, 250, 1e-3, 1e6])
  const start = random.pick([0, 1, -5, 1990, 2020, 1e4])
  const isEven = !isRare(random, 4)
  let at = start
  return Array.from({ length: count }, () => {
    const value = Number(at.toPrecision(12))
    at += step * (isEven ? 1 : random.below(4) - 1)
    return value
  })
}

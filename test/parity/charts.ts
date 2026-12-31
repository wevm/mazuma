// Makes random charts for the comparison of the two implementations. A new part of the one in
// TypeScript adds a generator to this file, or a choice to one of them.

import type { Random } from '../fuzz/random.js'

export type Json = { readonly [key: string]: unknown }

/** Makes one chart of a kind. */
export type Generator = (random: Random) => Json

const words = [
  'Jan', 'Feb', 'March', 'Q1', 'Q2', 'North America', 'Middle East and Africa', 'Zürich', '日本語',
  'a < b & "c"', 'Crème brûlée', 'x', 'WWWWWWWWWWWW', 'iiii', '👩‍👩‍👧 family', '2026', 'Москва',
  ' ', '', 'A name that is far too long for the space below one bar', '2026-12-30', '2026-13-01',
  'tab\there', '…',
]

/** Returns true for one of `count` calls. */
export const isRare = (random: Random, count: number): boolean => random.below(count) === 0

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

/** Returns a scale for the numbers of a chart. Most charts have a common one. */
const sizeOf = (random: Random): number =>
  isRare(random, 12)
    ? random.pick([1e-7, 1e-5, 1e-3, 1e10, 1e12, 1e13, 1e15, 1e17])
    : random.pick([0.1, 1, 10, 100, 1000, 5e4, 1e6, 3e8])

export const formats = [
  '$', '$,.2f', '.0%', '~s', '$~s', ',', '.1f', '.3f', ',.0f', '.1%', '$.2s', '', 'f', '%', '.9f',
]

/** Returns a color. Some of them share their dark form with a color of the theme. */
const toColor = (random: Random): Json =>
  random.pick([
    { color: '#30A46C', dark: '#3dd68c' },
    { color: '#0088FF' },
    { color: '#112233', dark: '#0091FF' },
    { color: '#FFFFFF', dark: '#FFFFFF' },
  ])

/** Returns the names on the base axis. */
function toNames(random: Random, count: number): readonly unknown[] {
  const kind = random.below(6)
  return Array.from({ length: count }, (_, i) => {
    if (kind === 0) return 2000 + i
    if (kind === 1) return `${random.pick(words)} ${i}`
    if (kind === 2) return random.pick(words)
    if (kind === 3 && isRare(random, 9)) return random.pick([null, true, 1.005, -0, 12345.678])
    if (kind === 3) return `n${i}`
    return `${words[i % 12]}${i >= 12 ? i : ''}`
  })
}

const widths = [60, 100, 180, 260, 320, 342, 480, 777, 1200, 4096]

/** Returns the options that every chart can have. */
export function toFrame(random: Random): Json {
  const text = () => random.pick([...words, 'Revenue by Region', 'W'.repeat(80)])
  return {
    ...(isRare(random, 2) && { title: text() }),
    ...(isRare(random, 3) && { subtitle: text() }),
    ...(isRare(random, 3) && { summary: random.pick(['average', 'last', 'total']) }),
    ...(isRare(random, 3) && { width: random.pick(widths) }),
    ...(isRare(random, 4) && { height: random.pick([60, 100, 150, 240, 333, 500, 1000]) }),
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
        random.pick([Number((size * (0.3 + random.below(20) / 10)).toPrecision(15)), null]),
      ],
    }),
  }
}

/** Makes bars: simple, stacked, beside each other, upright, and level. */
export const bars: Generator = (random) => {
  const size = sizeOf(random)
  const sign = random.pick([0, 0, 0, 20, 50, 100])
  const count = random.pick([1, 2, 3, 5, 8, 12, 13, 20, 40, 90, 200])
  const names = toNames(random, count)
  const cell = () => (isRare(random, 25) ? null : toNumber(random, size, sign))
  const isSplit = isRare(random, 3)
  const fields = isSplit ? ['v'] : [...'vwutsrq'].slice(0, random.pick([1, 1, 1, 2, 3, 7]))
  const kinds = words.slice(0, 1 + random.below(8))
  const data = names.flatMap((name) =>
    (isSplit ? kinds : ['']).map((kind) => ({
      name,
      ...(isSplit && { kind }),
      ...Object.fromEntries(fields.map((field) => [field, cell()])),
    })),
  )
  const isLevel = isRare(random, 3)
  const values = fields.length === 1 ? fields[0] : fields
  const [base, along] = isLevel ? ['y', 'x'] : ['x', 'y']
  const axes = {
    ...(isRare(random, 2) && { [along!]: toValueAxis(random, size) }),
    ...(isRare(random, 8) && { [base!]: { hidden: true } }),
  }
  return {
    ...toFrame(random),
    ...(Object.keys(axes).length > 0 && { axes }),
    data,
    marks: [
      {
        type: 'bar',
        // Two columns with numbers have no direction of their own.
        ...((isRare(random, 6) || names.some((name) => typeof name !== 'string')) && { along }),
        [base!]: 'name',
        [along!]: values,
        ...(isSplit && { fill: 'kind' }),
        ...(isRare(random, 8) && !isSplit && { fill: toColor(random) }),
        ...(isRare(random, 3) && { label: true }),
        ...(isRare(random, 3) && { stack: random.pick([true, false]) }),
      },
    ],
  }
}

const day = 864e5

/** Returns dates or moments at equal and at unequal distances. */
function toTimes(random: Random, count: number): readonly string[] {
  const step = random.pick([
    1e3, 6e4, 9e5, 36e5, 108e5, day, day, day, 7 * day, 30.4 * day, 365.25 * day,
  ])
  let at = Date.UTC(1990 + random.below(60), random.below(12), 1 + random.below(28))
  const isEven = !isRare(random, 4)
  return Array.from({ length: count }, () => {
    const text = new Date(at).toISOString()
    at += step * (isEven ? 1 : random.below(4))
    return step >= day ? text.slice(0, 10) : text.replace('.000', '')
  })
}

/** Returns numbers for a base axis, such as years. */
function toPlaces(random: Random, count: number): readonly number[] {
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

/** Makes lines over names, dates, and numbers. */
export const lines: Generator = (random) => {
  const size = sizeOf(random)
  const sign = random.pick([0, 0, 0, 20, 50, 100])
  const offset = isRare(random, 4) ? size * random.pick([1, 5, 100]) : 0
  const count = random.pick([1, 2, 3, 5, 8, 12, 13, 20, 40, 90, 200])
  const toBase = random.pick([toNames, toTimes, toTimes, toPlaces])
  const names = toBase(random, count)
  const holes = random.pick([1000, 1000, 25, 3])
  const cell = () =>
    isRare(random, holes) ? null : Number((toNumber(random, size, sign) + offset).toPrecision(15))
  const isSplit = isRare(random, 4)
  const fields = isSplit ? ['v'] : [...'vwutsr'].slice(0, random.pick([1, 1, 1, 2, 3, 6]))
  const kinds = words.slice(0, 1 + random.below(7))
  const data = names.flatMap((name) =>
    (isSplit ? kinds : ['']).map((kind) => ({
      name,
      ...(isSplit && { kind }),
      ...Object.fromEntries(fields.map((field) => [field, cell()])),
    })),
  )
  const isLevel = isRare(random, 6)
  const [base, along] = isLevel ? ['y', 'x'] : ['x', 'y']
  const axes = {
    ...(isRare(random, 2) && { [along!]: toValueAxis(random, size) }),
    ...(isRare(random, 4) && {
      [base!]: random.pick([
        { hidden: true },
        { grid: true },
        { ticks: 1 + random.below(8) },
        ...(toBase === toTimes ? [{ format: '%b %d' }, { format: '%Y-%m' }] : []),
        ...(toBase === toTimes || toBase === toNames ? [{ type: 'category' }] : []),
      ]),
    }),
  }
  return {
    ...toFrame(random),
    ...(Object.keys(axes).length > 0 && { axes }),
    data,
    marks: [
      {
        type: 'line',
        ...((isRare(random, 6) || names.some((name) => typeof name !== 'string')) && { along }),
        [base!]: 'name',
        [along!]: fields.length === 1 ? fields[0] : fields,
        ...(isSplit && { fill: 'kind' }),
        ...(isRare(random, 8) && !isSplit && { fill: toColor(random) }),
        ...(isRare(random, 3) && {
          curve: random.pick(['linear', 'monotone', 'step', 'step_after', 'step_before']),
        }),
        ...(isRare(random, 3) && { points: random.pick([true, false]) }),
      },
    ],
  }
}

/** Puts two or three marks on the same axes. */
export const mixed: Generator = (random) => {
  const { axes, data, marks: [first], ...frame } = random.pick([bars, lines])(random) as {
    axes?: Json
    data: readonly Json[]
    marks: readonly Json[]
  }
  const fields = Object.keys(data[0] ?? {}).filter((key) => key !== 'name' && key !== 'kind')
  const [base, along] = first!['y'] === 'name' ? ['y', 'x'] : ['x', 'y']
  const others = Array.from({ length: 1 + random.below(2) }, () => ({
    type: random.pick(['bar', 'line', 'line']),
    along,
    [base!]: 'name',
    [along!]: random.pick(fields),
    ...(isRare(random, 4) && { fill: toColor(random) }),
  }))
  return { ...frame, ...(axes && { axes }), data, marks: [{ ...first, along }, ...others] }
}

export const generators: Readonly<Record<string, Generator>> = { bars, lines, mixed }

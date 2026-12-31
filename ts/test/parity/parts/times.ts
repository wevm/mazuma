// Lines, areas, and bars over seconds and over thousands of years, with patterns for dates and
// numbers.

import type { Random } from '../../fuzz/random.js'
import {
  day,
  type Generator,
  isRare,
  type Json,
  type Part,
  sizeOf,
  toFrame,
  toNumber,
  toValueAxis,
} from '../values.js'
import { toOptions } from './axes.js'

/** The first and the last moment that a chart file can name. */
const least = Date.parse('0001-01-01T00:00:00Z')
const most = Date.parse('9999-12-31T23:59:59Z')

/** Writes a moment in one of the forms that a chart file takes. */
function toText(random: Random, at: number, isDay: boolean): string {
  const [date, clock] = new Date(at).toISOString().slice(0, 19).split('T') as [
    string,
    string,
  ]
  if (isDay) return date
  const between = random.pick(['T', 'T', ' '])
  const end = random.pick([
    '',
    'Z',
    'Z',
    '.5Z',
    '.125',
    '+00:00',
    '+05:30',
    '-11:00',
  ])
  return `${date}${between}${isRare(random, 4) ? clock.slice(0, 5) : clock}${end}`
}

/** Returns moments at some distance from each other. */
function toMoments(random: Random, count: number): readonly string[] {
  const step = random.pick([
    100,
    1e3,
    7e3,
    6e4,
    9e5,
    36e5,
    108e5,
    day,
    day,
    2 * day,
    7 * day,
    30.4 * day,
    91 * day,
    365.25 * day,
    3652.5 * day,
    36525 * day,
    365250 * day,
  ])
  const room = Math.max(most - least - step * count * 2, 0)
  let at = least + Math.floor((random.below(1e6) / 1e6) * room)
  if (isRare(random, 2)) at = Date.UTC(2024, random.below(30), random.below(28))
  const isDay = step >= day
  if (isDay) at = Math.floor(at / day) * day
  const found: string[] = []
  for (let i = 0; i < count && at <= most; i++) {
    found.push(toText(random, at, isDay))
    at += step * random.pick([1, 1, 1, 1, 0, 2])
  }
  return found
}

const codes = [
  '%Y',
  '%y',
  '%m',
  '%d',
  '%e',
  '%b',
  '%B',
  '%a',
  '%A',
  '%H',
  '%M',
  '%S',
  '%%',
]
const signs = [' ', '-', '/', ':', ', ', 'é', '👋', '$&', '']

/** Returns a pattern with some codes and with letters between them. */
const toPattern = (random: Random): string =>
  Array.from(
    { length: 1 + random.below(4) },
    () => random.pick(codes) + random.pick(signs),
  ).join('')

/** Returns any pattern for numbers. */
const toNumbers = (random: Random): string =>
  random.pick(['', '$']) +
  random.pick(['', ',']) +
  random.pick(['', '', `.${random.below(10)}`]) +
  random.pick(['', '~']) +
  random.pick(['', '%', 'f', 's'])

export const make: Generator = (random) => {
  const isLevel = isRare(random, 5)
  const [base, along] = isLevel ? ['y', 'x'] : ['x', 'y']
  const size = sizeOf(random)
  const moments = toMoments(random, random.pick([1, 2, 3, 5, 12, 40, 200]))
  const data = moments.map((name) => ({ name, v: toNumber(random, size, 20) }))
  const [first, last] = [moments[0]!, moments.at(-1)!]
  const isOpen = first.slice(0, 10) < last.slice(0, 10)
  const { format: _, ...values } = toValueAxis(random, size)
  const axes = {
    [base!]: {
      ...(isRare(random, 2) && { format: toPattern(random) }),
      ...(isRare(random, 4) && { ticks: 1 + random.below(12) }),
      ...(isRare(random, 6) && { ticks: moments.slice(0, 5) }),
      ...(isRare(random, 6) &&
        isOpen && { domain: [first, random.pick([null, 'data'])] }),
      ...(isRare(random, 4) && toOptions(random, !isLevel)),
    },
    [along!]: {
      ...values,
      ...(isRare(random, 2) && { format: toNumbers(random) }),
    },
  }
  const type = random.pick(['area', 'bar', 'line', 'line'])
  const mark = { type, along, [base!]: 'name', [along!]: 'v' }
  return { ...toFrame(random), axes, data, marks: [mark] }
}

export const part: Part = { make }

// Lines, areas, bars, and rules on axes that bend their numbers.

import type { Random } from '../../fuzz/random.js'
import {
  type Generator,
  isRare,
  type Json,
  type Part,
  toFrame,
  toNames,
  toNumber,
} from '../values.js'
import { toOptions } from './axes.js'

/** Returns numbers above zero over some powers of ten. */
export function toSizes(random: Random, count: number): () => number {
  const start = random.pick([1e-9, 1e-4, 0.01, 1, 1, 10, 500, 1e6])
  const span = random.pick([1.5, 10, 100, 1e4, 1e7, 1e10])
  const exponents = Array.from(
    { length: count },
    () => random.below(1000) / 1000,
  )
  let next = 0
  return () => {
    const share = exponents[next++ % count]!
    const value = start * (1 + (span - 1) * share * share * share)
    // Round numbers and powers of ten lie exactly on a line of the grid.
    return Number(value.toPrecision(random.pick([1, 1, 2, 3, 12])))
  }
}

/** Returns options that suit the numbers of an axis. */
export function toEnds(
  random: Random,
  values: readonly number[],
  isLog: boolean,
): Json {
  const [least, most] = [Math.min(...values), Math.max(...values)]
  const round = (value: number) => Number(value.toPrecision(12))
  const start = !isLog && isRare(random, 3) ? 0 : round(least)
  const low = random.pick([
    null,
    'data',
    start,
    round(start / 3),
    { times: 0.5 },
  ])
  const end = random.pick([
    null,
    'data',
    round(most),
    round(most * 7),
    { times: 2 },
  ])
  const isEmpty =
    typeof low === 'number' && typeof end === 'number' && low >= end
  return {
    ...(isRare(random, 3) && { domain: [low, isEmpty ? null : end] }),
    ...(isRare(random, 6) && {
      format: random.pick(['$', ',.2f', '~s', '.0%', '.1f']),
    }),
    ...(isRare(random, 6) && {
      ticks: random.pick([
        1 + random.below(9),
        [round(least), round(most / 2), round(most)],
      ]),
    }),
    ...(isRare(random, 12) && most > 0 && { tick_step: round(most / 5) }),
    ...(isRare(random, 8) && { zero: random.pick([true, false]) }),
  }
}

/** Returns the type of an axis. */
export const toType = (random: Random, isLog: boolean): Json =>
  isLog
    ? { type: 'log' }
    : {
        type: 'power',
        ...(isRare(random, 2) && {
          exponent: random.pick([0.01, 1 / 3, 0.75, 1, 1.5, 2, 3.7]),
        }),
      }

export const make: Generator = (random) => {
  const count = random.pick([1, 2, 3, 5, 12, 40, 150])
  const isLog = random.below(2) === 0
  const isLevel = isRare(random, 4)
  const isBent = isRare(random, 3)
  const [base, along] = isLevel ? ['y', 'x'] : ['x', 'y']
  const toSize = toSizes(random, count)
  const isSigned = !isLog && isRare(random, 3)
  const hole = random.pick([1e4, 1e4, 9])
  const cell = () => {
    const value = toSize()
    if (isRare(random, hole)) return null
    return isSigned && isRare(random, 2) ? -value : value
  }
  const places = toSizes(random, count)
  const names = isBent
    ? Array.from({ length: count }, places)
    : toNames(random, count)
  const data = names.map((name) => ({ name, v: cell(), w: cell() }))
  const values = data.flatMap(({ v, w }) =>
    [v, w].filter((value) => value !== null),
  )
  const kinds = isLog && !isBent ? ['line'] : ['area', 'bar', 'line']
  const isPlain = isLog && isBent
  const type = random.pick(kinds)
  const own = isPlain ? {} : toType(random, isLog)
  const axes = {
    [along!]: {
      ...own,
      ...(values[0] !== undefined && toEnds(random, values, isLog)),
      ...(isRare(random, 3) && toOptions(random, isLevel)),
    },
    ...(isBent && {
      [base!]: {
        ...toType(random, isPlain || isRare(random, 2)),
        ...toEnds(random, names as readonly number[], true),
        ...(isRare(random, 3) && toOptions(random, !isLevel)),
      },
    }),
  }
  const goal = Number((values[0] ?? 2).toPrecision(2))
  // A range has no base at zero, so bars and areas can show one on a log axis.
  const isRange = isLog && !isBent && isRare(random, 3)
  const ends = { [`${along}1`]: 'v', [`${along}2`]: 'w' }
  const mark = isRange
    ? { type: random.pick(['area', 'bar']), ...ends }
    : { type, [along!]: isRare(random, 3) ? ['v', 'w'] : 'v' }
  const rule = { type: 'rule', [base!]: toNumber(random, 9, 0) + 1 }
  return {
    ...toFrame(random),
    axes,
    data,
    marks: [
      { ...mark, along, [base!]: 'name' },
      ...(isRare(random, 4)
        ? [{ type: 'rule', [along!]: goal, label: 'Goal' }]
        : []),
      ...(isRare(random, 6) && isBent ? [rule] : []),
    ],
  }
}

export const part: Part = { cases: ['log'], make }

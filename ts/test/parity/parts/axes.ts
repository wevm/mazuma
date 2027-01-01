// Every option of an axis, and more than two axes.

import type { Random } from '../../fuzz/random.js'
import { type Generator, isRare, type Json, type Part } from '../values.js'
import { make as makeMixed } from './mixed.js'

/** Returns whether every value on an axis is a number. */
const holds = (data: readonly Json[], field: unknown) =>
  data.every(
    (row) =>
      row[field as string] == null || typeof row[field as string] === 'number',
  )

/** Returns options that suit each axis. */
export function toOptions(random: Random, isLevel: boolean): Json {
  const words = ['Deals', 'A title that is wide', 'Å']
  const sides = isLevel ? ['bottom', 'top'] : ['left', 'right']
  const own = { text: random.pick(words), rotate: random.pick([true, false]) }
  return {
    ...(isRare(random, 4) && { reverse: random.pick([true, false]) }),
    ...(isRare(random, 4) && { side: random.pick(sides) }),
    ...(isRare(random, 3) && { title: random.pick([...words, own]) }),
    ...(isRare(random, 6) && {
      padding: random.pick([0, 12, [30, 4], [500, 500]]),
    }),
    ...(isRare(random, 10) && { size: random.pick([0, 24, 90]) }),
    ...(isRare(random, 8) && { hidden: true }),
    ...(isRare(random, 8) && { grid: random.pick([true, false]) }),
    ...(isRare(random, 3) && {
      labels: random.pick([
        'all',
        'auto',
        'start',
        'end',
        'start_end',
        'even',
        'wrap',
      ]),
    }),
    ...(isRare(random, 6) && { every: 1 + random.below(4) }),
    ...(isRare(random, 6) && { min_gap: random.pick([0, 9, 40]) }),
    ...(isRare(random, 6) && {
      rotate: random.pick([-90, -45, -20, 30, 45, 90]),
    }),
    ...(isRare(random, 8) && { inside: random.pick([true, false]) }),
  }
}

/** Returns options for an axis that holds numbers. */
function toNumbers(random: Random, size: number): Json {
  const round = (value: number) => Number(value.toPrecision(12))
  const add = round(-size / 4)
  const end = () =>
    random.pick([null, 'data', { times: 1.1 }, { add }, { times: 0.5, add: 1 }])
  return {
    ...(isRare(random, 5) && { zero: random.pick([true, false]) }),
    ...(isRare(random, 5) && { domain: [end(), end()] }),
    ...(isRare(random, 6) && {
      ticks: [0, round(size / 4), round(size / 2), size, 0.333],
    }),
    ...(isRare(random, 8) && {
      tick_step: round(random.pick([size / 5, size / 40])),
    }),
  }
}

export const make: Generator = (random) => {
  const chart = makeMixed(random)
  const {
    axes: own = {},
    data,
    marks,
  } = chart as {
    axes?: Readonly<Record<string, Json>> | undefined
    data: readonly Json[]
    marks: readonly Json[]
  }
  const isLevel = marks[0]!['y'] === 'name'
  const cells = data.flatMap((row) => Object.values(row))
  const values = cells.filter((cell) => typeof cell === 'number')
  const size = Number(Math.max(1, ...values.map(Math.abs)).toPrecision(3))
  const isNamed =
    !holds(data, 'name') || marks.some((mark) => mark['type'] === 'bar')
  // The marks after the first one can have axes of their own.
  const moved = marks.map((mark, i) => {
    if (!i || !isRare(random, 3)) return mark
    return {
      ...mark,
      axis: random.pick([isLevel ? 'x2' : 'y2', isLevel ? 'x3' : 'y3']),
    }
  })
  const names = new Set([
    'x',
    'y',
    ...moved.flatMap((mark) => (mark as Json)['axis'] ?? []),
  ])
  const axes = Object.fromEntries(
    [...(names as Set<string>)].map((name) => {
      const isBase = name === (isLevel ? 'y' : 'x')
      const numbers = !isBase || !isNamed ? toNumbers(random, size) : {}
      return [
        name,
        {
          ...own[name],
          ...toOptions(random, name < 'y'),
          ...(!isBase && numbers),
        },
      ]
    }),
  )
  const margin = random.pick([
    20,
    60,
    { left: 90, bottom: 40 },
    { top: 5, right: 5 },
  ])
  return { ...chart, axes, marks: moved, ...(isRare(random, 10) && { margin }) }
}

export const part: Part = { cases: ['turned', 'rotate-wrap'], make }

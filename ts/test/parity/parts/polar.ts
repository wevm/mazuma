// Radars, roses, and rings: areas, bars, and lines on an angle and a radius.

import type { Random } from '../../fuzz/random.js'
import {
  type Generator,
  isRare,
  type Json,
  type Part,
  sizeOf,
  toColor,
  toNames,
  toNumber,
  toPlaces,
  toTimes,
  toValueAxis,
  words,
} from '../values.js'
import { toPaint } from './look.js'
import { toCircle, toLabel, toRound, toTexture } from './pies.js'
import { toEnds, toSizes, toType } from './scales.js'

const stacks = [true, true, false, 'a']

/** Returns a mark on the two fields. */
function toMark(
  random: Random,
  fields: readonly string[],
  isSplit: boolean,
): Json {
  const type = random.pick(['area', 'bar', 'bar', 'line'])
  const isBar = type === 'bar'
  const paint = isRare(random, 4) ? toPaint(random) : {}
  const y = isSplit || isRare(random, 4) ? random.pick(fields) : fields
  return {
    type,
    x: 'name',
    ...(type !== 'line' && isRare(random, 8) ? { y1: 'v', y2: 'w' } : { y }),
    ...paint,
    ...(isSplit && { fill: 'kind' }),
    ...(isRare(random, 8) && !isSplit && { fill: toColor(random) }),
    ...(isRare(random, 8) &&
      !isSplit && { fill: { ...toColor(random), ...toTexture(random) } }),
    ...(type !== 'line' && isRare(random, 2) && { stack: random.pick(stacks) }),
    ...(type !== 'line' &&
      isRare(random, 8) && { offset: random.pick(['percent', 'zero']) }),
    ...(!isBar && isRare(random, 3) && { points: random.pick([true, false]) }),
    ...(!isBar && isRare(random, 4) && { connect: true }),
    ...(type === 'area' &&
      isRare(random, 3) && { line: random.pick([true, false]) }),
    ...(isBar && {
      ...(isSplit && isRare(random, 3) && { group: 'kind' }),
      ...(isRare(random, 4) && { background: true }),
      ...(isRare(random, 5) && { gap: random.pick([0, 1, 6]) }),
      ...(isRare(random, 6) && { min_length: random.pick([1, 6]) }),
      ...(isRare(random, 3) && { radius: random.pick([0, 3, 40]) }),
      ...(isRare(random, 5) && { width: random.pick([0.05, 0.5, 1]) }),
      ...(isRare(random, 3) && {
        label: toLabel(random, [
          'outside',
          'inside',
          'center',
          'end',
          'inside_start',
          'inside_end',
        ]),
      }),
    }),
  }
}

/** Returns a chart whose angle or whose radius bends its numbers. */
function makeBent(random: Random): Json {
  const count = random.pick([1, 2, 3, 5, 8, 12, 40])
  const isLog = random.below(2) === 0
  // The axis with the positions bends its numbers too, or it alone.
  const isBase = isRare(random, 3)
  const isValue = !isBase || isRare(random, 2)
  const cell = toSizes(random, count)
  const places = toSizes(random, count)
  const names = isBase
    ? Array.from({ length: count }, places)
    : toNames(random, count)
  const data = names.map((name) => ({
    name,
    v: cell(),
    w: isRare(random, 9) ? null : cell(),
  }))
  const values = data.flatMap(({ v, w }) => [v, ...(w === null ? [] : [w])])
  const isRange = random.below(2) === 0
  // A bar and an area without two ends start at zero, and a logarithm has none.
  const type = random.pick(
    isRange ? ['area', 'bar'] : isLog ? ['line'] : ['area', 'bar', 'line'],
  )
  const mark: Json = {
    type,
    along: 'y',
    x: 'name',
    ...(isRange
      ? { y1: 'v', y2: 'w' }
      : { y: isRare(random, 2) ? ['v', 'w'] : 'v' }),
    ...(isRare(random, 4) && { fill: toColor(random) }),
  }
  return {
    ...toRound(random),
    axes: {
      x: isBase
        ? {
            ...toType(random, isRare(random, 2)),
            ...toEnds(random, names as number[], true),
          }
        : {},
      y: {
        ...(isValue && toType(random, isLog)),
        ...toEnds(random, values, isLog && isValue),
      },
    },
    coordinates: {
      type: 'polar',
      ...toCircle(random),
      ...(type === 'bar' && isRare(random, 2) && { angle: 'y' }),
    },
    data,
    marks: [mark],
  }
}

export const make: Generator = (random) => {
  if (isRare(random, 5)) return makeBent(random)
  const size = sizeOf(random)
  const count = random.pick([1, 2, 3, 4, 5, 6, 8, 12, 25, 40])
  const kind = random.below(8)
  const names =
    kind === 0
      ? toPlaces(random, count)
      : kind === 1
        ? toTimes(random, count)
        : toNames(random, count)
  const isSplit = isRare(random, 4)
  const sign = random.pick([0, 0, 0, 30])
  const cell = () => (isRare(random, 20) ? null : toNumber(random, size, sign))
  const data = names.flatMap((name) =>
    (isSplit ? words.slice(0, 1 + random.below(3)) : ['a']).map((kind) => ({
      name,
      kind,
      v: cell(),
      w: cell(),
      u: cell(),
    })),
  )
  const fields = ['v', 'w', 'u'].slice(0, 1 + random.below(3))
  const marks: Json[] = [toMark(random, fields, isSplit)]
  if (isRare(random, 5)) marks.push(toMark(random, ['w'], false))
  const isRing = marks.every(({ type }) => type === 'bar') && isRare(random, 2)
  const x = {
    ...(isRare(random, 8) && { hidden: true }),
    ...(isRare(random, 8) && { grid: random.pick([true, false]) }),
    ...(isRare(random, 8) && { reverse: true }),
  }
  const y = {
    ...(isRare(random, 2) && toValueAxis(random, size)),
    ...(isRare(random, 8) && { reverse: true }),
  }
  if (isRare(random, 8)) marks.push({ type: 'text', text: { value: '65%' } })
  return {
    ...toRound(random),
    ...(isRare(random, 2) && { axes: { x, y } }),
    coordinates: {
      type: 'polar',
      ...toCircle(random),
      ...(isRing && { angle: 'y' }),
      ...(isRare(random, 6) && { label_angle: random.pick([0, 45, 90]) }),
    },
    data,
    // Two columns with numbers have no direction of their own.
    marks: marks.map((mark) =>
      mark['type'] === 'text' ? mark : { ...mark, along: 'y' },
    ),
  }
}

export const part: Part = { cases: ['radar', 'rings', 'rose'], make }

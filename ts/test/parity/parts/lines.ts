// Lines over names, dates, and numbers.

import {
  type Generator,
  isRare,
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

export const make: Generator = (random) => {
  const size = sizeOf(random)
  const sign = random.pick([0, 0, 0, 20, 50, 100])
  const offset = isRare(random, 4) ? size * random.pick([1, 5, 100]) : 0
  const count = random.pick([1, 2, 3, 5, 8, 12, 13, 20, 40, 90, 200])
  const toBase = random.pick([toNames, toTimes, toTimes, toPlaces])
  const names = toBase(random, count)
  const holes = random.pick([1000, 1000, 25, 3])
  const cell = () =>
    isRare(random, holes)
      ? null
      : Number((toNumber(random, size, sign) + offset).toPrecision(15))
  const isSplit = isRare(random, 4)
  const fields = isSplit
    ? ['v']
    : [...'vwutsr'].slice(0, random.pick([1, 1, 1, 2, 3, 6]))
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
        ...(toBase === toTimes
          ? [{ format: '%b %d' }, { format: '%Y-%m' }]
          : []),
        ...(toBase === toTimes || toBase === toNames
          ? [{ type: 'category' }]
          : []),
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
        ...((isRare(random, 6) ||
          names.some((name) => typeof name !== 'string')) && { along }),
        [base!]: 'name',
        [along!]: fields.length === 1 ? fields[0] : fields,
        ...(isSplit && { fill: 'kind' }),
        ...(isRare(random, 8) && !isSplit && { fill: toColor(random) }),
        ...(isRare(random, 3) && {
          curve: random.pick([
            'linear',
            'monotone',
            'step',
            'step_after',
            'step_before',
          ]),
        }),
        ...(isRare(random, 3) && { points: random.pick([true, false]) }),
      },
    ],
  }
}

export const part: Part = { cases: ['daily', 'gaps-curves', 'lines'], make }

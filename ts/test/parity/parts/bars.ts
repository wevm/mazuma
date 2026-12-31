// Bars: simple, stacked, beside each other, upright, and level.

import {
  type Generator,
  isRare,
  type Part,
  sizeOf,
  toColor,
  toFrame,
  toNames,
  toNumber,
  toValueAxis,
  words,
} from '../values.js'

export const make: Generator = (random) => {
  const size = sizeOf(random)
  const sign = random.pick([0, 0, 0, 20, 50, 100])
  const count = random.pick([1, 2, 3, 5, 8, 12, 13, 20, 40, 90, 200])
  const names = toNames(random, count)
  const cell = () => (isRare(random, 25) ? null : toNumber(random, size, sign))
  const isSplit = isRare(random, 3)
  const fields = isSplit
    ? ['v']
    : [...'vwutsrq'].slice(0, random.pick([1, 1, 1, 2, 3, 7]))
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
        ...((isRare(random, 6) ||
          names.some((name) => typeof name !== 'string')) && { along }),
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

export const part: Part = {
  cases: [
    'grouped',
    'level',
    'monthly',
    'narrow',
    'stacked',
    'time-bars',
    'vertical-line',
  ],
  make,
}

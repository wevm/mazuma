// Bars, areas, and lines between two dates, as in a plan of a project.

import {
  day,
  type Generator,
  isRare,
  type Json,
  type Part,
  toColor,
  toFrame,
  toNames,
  toPlaces,
  toTimes,
} from '../values.js'
import { toOptions } from './axes.js'

export const make: Generator = (random) => {
  const count = 1 + random.below(isRare(random, 4) ? 40 : 8)
  const isLevel = isRare(random, 2)
  const [base, along] = isLevel ? ['y', 'x'] : ['x', 'y']
  const times = toTimes(random, count)
  const names = random.pick([toNames, toNames, toPlaces, toTimes])(
    random,
    count,
  )
  const isDay = times.every((time) => time.length === 10)
  const write = (at: number) => {
    const text = new Date(at).toISOString()
    return isDay ? text.slice(0, 10) : text
  }
  const step = random.pick([day, 3 * day, 45 * day])
  const data = times.map((from, i): Json => ({
    name: names[i],
    from: isRare(random, 20) ? null : from,
    to: isRare(random, 20)
      ? null
      : write(Date.parse(from) + random.below(9) * step),
    kind: random.pick(['Plan', 'Work']),
  }))
  const type = random.pick(['area', 'bar', 'bar', 'bar', 'line'])
  const isFixed = isRare(random, 6)
  const mark = {
    type,
    along,
    [base!]: 'name',
    [`${along}1`]: 'from',
    [`${along}2`]: isFixed ? { value: times.at(-1) } : 'to',
    ...(isRare(random, 3) && { fill: random.pick(['kind', toColor(random)]) }),
    ...(isRare(random, 6) && { name: 'Work' }),
    ...(isRare(random, 6) && { stack: false }),
  }
  const axes = Object.fromEntries(
    [base!, along!]
      .filter(() => isRare(random, 3))
      .map((name) => {
        const own = toOptions(random, name === 'x') as {
          readonly [key: string]: unknown
        }
        return [name, own]
      }),
  )
  return {
    ...toFrame(random),
    ...(Object.keys(axes)[0] && { axes }),
    data,
    marks: [mark],
  }
}

export const part: Part = { make }

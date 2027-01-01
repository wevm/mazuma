import * as path from 'node:path'
import { expect, test } from 'vite-plus/test'
import * as Search from '../test/fuzz/search.js'
import { parts } from '../test/parity/parts.js'
import { shrink } from '../test/parity/shrink.js'
import * as Stops from '../test/parity/stops.js'
import type { Json } from '../test/parity/values.js'

const runs = Search.countOf(2_000)
const cases = Search.readCases<Json>(
  path.join(import.meta.dirname, 'Panel.fuzz'),
)
test.each(cases)(
  'the panel of $name that once differed has the values of the core',
  (item) => {
    expect(Stops.compare(item.input)).toBeNull()
  },
)

test.for(Object.entries(parts))(
  `the values below a pointer are the ones of the core in ${runs} random charts of %s`,
  { timeout: 0 },
  async ([name, { make }]) => {
    let compared = 0
    const check = async (chart: Json) => {
      const difference = Stops.compare(chart)
      if (difference !== undefined) compared += 1
      return difference ?? null
    }
    const failures = await Search.search({
      check,
      make,
      name: `stops-${name}`,
      runs,
      shrink: async (chart) => shrink(chart, (own) => !!Stops.compare(own)),
      workers: 1,
    })
    expect(failures).toEqual([])
    expect(compared).toBeGreaterThan(runs / 2)
  },
)

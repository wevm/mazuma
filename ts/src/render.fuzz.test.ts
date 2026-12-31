import * as path from 'node:path'
import { expect, test } from 'vitest'
import * as Search from '../../test/fuzz/search.js'
import * as Charts from '../../test/parity/charts.js'
import * as Oracle from '../../test/parity/oracle.js'
import { shrink } from '../../test/parity/shrink.js'

let compared = 0
/** Returns the first line that the two implementations write in another way. */
async function check(chart: Charts.Json): Promise<string | null> {
  const difference = Oracle.compare(chart)
  if (difference !== undefined) compared += 1
  if (!difference) return null
  const { blood, line, typescript } = difference
  return `line ${line}\n  Blood:      ${blood}\n  TypeScript: ${typescript}`
}

const cases = Search.readCases<Charts.Json>(path.join(import.meta.dirname, 'render.fuzz'))
test.each(cases)('the chart $name that once differed has the bytes of the core', async (item) => {
  expect(await check(item.input)).toBeNull()
})

test.for(Object.entries(Charts.generators))(
  `${Search.runs} random charts with %s have the bytes of the core`,
  { timeout: 0 },
  async ([name, make]) => {
    compared = 0
    const failures = await Search.search({
      check,
      make,
      name: `parity-${name}`,
      shrink: async (chart) => shrink(chart, (own) => !!Oracle.compare(own)),
      workers: 1,
    })
    expect(failures).toEqual([])
    // The core refuses some charts that are too small, and most of the others need a comparison.
    expect(compared).toBeGreaterThan(Search.runs / 2)
  },
)

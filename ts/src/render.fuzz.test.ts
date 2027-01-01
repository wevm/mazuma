import * as path from 'node:path'
import { expect, test } from 'vite-plus/test'
import * as Search from '../test/fuzz/search.js'
import * as Oracle from '../test/parity/oracle.js'
import { parts } from '../test/parity/parts.js'
import { shrink } from '../test/parity/shrink.js'
import type { Json } from '../test/parity/values.js'

let compared = 0
/** Returns the first line that the two implementations write in another way. */
async function check(chart: Json): Promise<string | null> {
  const difference = Oracle.compare(chart)
  if (difference !== undefined) compared += 1
  if (!difference) return null
  const { blood, line, typescript } = difference
  return `line ${line}\n  Blood:      ${blood}\n  TypeScript: ${typescript}`
}

const runs = Search.countOf(2_000)
const cases = Search.readCases<Json>(
  path.join(import.meta.dirname, 'render.fuzz'),
)
test.each(cases)(
  'the chart $name that once differed has the bytes of the core',
  async (item) => {
    expect(await check(item.input)).toBeNull()
  },
)

test.for(Object.entries(parts))(
  `${runs} random charts of %s have the bytes of the core`,
  { timeout: 0 },
  async ([name, { make }]) => {
    compared = 0
    const failures = await Search.search({
      check,
      make,
      name: `parity-${name}`,
      runs,
      shrink: async (chart) => shrink(chart, Oracle.toTest(chart)),
      workers: 1,
    })
    expect(failures).toEqual([])
    // The core refuses some charts that are too small, and most of the others
    // need a comparison.
    expect(compared).toBeGreaterThan(runs / 2)
  },
)

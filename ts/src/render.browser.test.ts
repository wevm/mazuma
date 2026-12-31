import { load } from '@wevm/sanguine'
import { expect, test } from 'vitest'
import * as Random from '../../test/fuzz/random.js'
import * as Charts from '../../test/parity/charts.js'
import * as Oracle from '../../test/parity/oracle.js'

const runs = 1_000

// Each engine has its own code for numbers, and no digit of the output may depend on it.
test.for(Object.entries(Charts.generators))(
  `${runs} random charts with %s have the bytes of the core in this browser`,
  { timeout: 120_000 },
  async ([, make]) => {
    await load()
    for (let run = 0; run < runs; run++) {
      const chart = make(Random.create(run))
      expect(Oracle.compare(chart) ?? null, `run ${run}: ${JSON.stringify(chart)}`).toBeNull()
    }
  },
)

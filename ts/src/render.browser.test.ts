import { load } from '@wevm/sanguine'
import { expect, test } from 'vitest'
import * as Random from '../../test/fuzz/random.js'
import * as Oracle from '../../test/parity/oracle.js'
import { parts } from '../../test/parity/parts.js'

const runs = 500

// Each engine has its own code for numbers, and no digit of the output may depend on it.
test.for(Object.entries(parts))(
  `${runs} random charts of %s have the bytes of the core in this browser`,
  { timeout: 120_000 },
  async ([, { make }]) => {
    await Promise.all([load(), load({ kind: 'round' })])
    for (let run = 0; run < runs; run++) {
      const chart = make(Random.create(run))
      expect(Oracle.compare(chart) ?? null, `run ${run}: ${JSON.stringify(chart)}`).toBeNull()
    }
  },
)

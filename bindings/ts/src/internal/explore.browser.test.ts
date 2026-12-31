import { beforeEach, describe, expect, test } from 'vitest'
import { page } from 'vitest/browser'
import * as Marks from '../../../../test/browser/marks.js'
import * as Reader from '../../../../test/browser/reader.js'
import * as Gestures from '../../../../test/recharts/gestures.js'

/** The largest distance between two marks, in pixels. */
const limit = 1

beforeEach(async () => {
  await page.viewport(960, 900)
})

describe.each(Gestures.names)('%s', (name) => {
  const { steps } = Gestures.read(name)

  test('each gesture has the result that it has in Recharts', { timeout: 60_000 }, async () => {
    const { charts, run } = Gestures.show(name, Gestures.core)
    await Promise.all(charts.map((chart) => chart.ready))
    for (const chart of charts) Reader.onClose(chart.destroy)
    for (const [index, { charts: wanted, gesture }] of steps.entries()) {
      if (gesture) await run(gesture, wanted)
      for (const [i, state] of wanted.entries()) {
        const read = () => Marks.read(charts[i]!, `#chart-${i}`)
        const step = `step ${index}, chart ${i}, ${JSON.stringify(gesture)}`
        await expect.poll(() => read().range, { message: step }).toEqual(state.range)
        await expect.poll(() => read().domains, { message: step }).toEqual(state.domains)
        await expect.poll(() => read().tooltip, { message: step }).toBe(state.tooltip)
        const missed = () => Marks.compare(read(), state, limit)
        await expect.poll(missed, { message: step }).toEqual([])
      }
    }
  })
})

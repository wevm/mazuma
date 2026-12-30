import { type Chart, ChartError, layout, render } from '@wevm/sanguine'
import { expect, test } from 'vitest'
import * as Charts from '../../../test/fuzz/charts.js'
import * as Search from '../../../test/fuzz/search.js'

const seeds = Charts.readSeeds().filter((seed) => seed.name.endsWith('.json'))

/** Returns what goes wrong when the library draws a chart in each of its forms. */
async function check(input: string): Promise<string | null> {
  let chart: Chart
  try {
    chart = JSON.parse(input)
  } catch {
    return null
  }
  // TypeScript refuses a chart without a list of marks, and the library reads that list first.
  if (!Array.isArray(chart?.marks) || chart.marks.some((mark) => !mark)) return null
  try {
    const svg = render(chart)
    layout(chart)
    return render(chart, { as: 'html' }).includes(svg) ? null : 'the HTML holds another picture'
  } catch (error) {
    return error instanceof ChartError ? null : String(error)
  }
}

test(`${Search.runs} strange charts draw in each form or fail with a message`, {
  timeout: 0,
}, async () => {
  const make: Search.search.Options<string>['make'] = (random) =>
    Charts.make(random, random.pick(seeds), seeds)
  expect(await Search.search({ check, make, name: 'library', workers: 1 })).toEqual([])
})

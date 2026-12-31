import * as fs from 'node:fs'
import * as path from 'node:path'
import { type Chart, ChartError, CrashError, layout, render } from '@wevm/sanguine'
import { expect, test } from 'vitest'
import * as Charts from '../../../test/fuzz/charts.js'
import * as Search from '../../../test/fuzz/search.js'
import * as Package from '../../../test/package.js'

const seeds = Charts.readSeeds().filter((seed) => seed.name.endsWith('.json'))

/** Returns the HTML of the small core, or nothing for a chart that it leaves. */
function renderSmall(chart: Chart, module: WebAssembly.Module): string | undefined {
  try {
    return render(chart, { as: 'html', module })
  } catch (error) {
    if (error instanceof CrashError) return undefined
    throw error
  }
}

/** Returns what goes wrong when the library draws a chart in each of its forms. */
async function check(input: string, small: WebAssembly.Module): Promise<string | null> {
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
    const html = render(chart, { as: 'html' })
    if (!html.includes(svg)) return 'the HTML holds another picture'
    return (renderSmall(chart, small) ?? html) === html ? null : 'the small core differs'
  } catch (error) {
    return error instanceof ChartError ? null : String(error)
  }
}

test(`${Search.runs} strange charts draw in each form or fail with a message`, {
  timeout: 0,
}, async () => {
  const make: Search.search.Options<string>['make'] = (random) =>
    Charts.make(random, random.pick(seeds), seeds)
  const file = path.join(Package.library, 'dist/internal/small.wasm')
  const small = new WebAssembly.Module(fs.readFileSync(file))
  const run = (input: string) => check(input, small)
  expect(await Search.search({ check: run, make, name: 'library', workers: 1 })).toEqual([])
})

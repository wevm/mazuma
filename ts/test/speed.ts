// Measures the speed of charts in Chromium. Run `bun test/speed.ts`. The charts
// have a tooltip and no motion. Vite bundles each page as for a release. The
// site runs on this machine, so the time of a real network comes on top.

import * as os from 'node:os'
import { type Browser, chromium } from 'playwright'
import * as Bundle from './bundle.js'
import * as Package from './package.js'
import * as Site from './site.js'

const visits = 30
const drawings = 200

/** Returns code that draws a chart, and a function that makes the next one. */
const toCode = (type: string, axis: string) => `
import { Axes, Chart, Marks, Parts, Scale } from '${Package.name}'
const parts = [Parts.tooltip(), ${type === 'line' ? 'Parts.ruleCursor(), ' : ''}Parts.keys()]
const marks = [Marks.${type}({ x: 'at', y: 'value' })]
const own = { x: { scale: Scale.${axis === 'time' ? 'time' : 'band'} } }
const axes = ${type === 'polarBar' ? 'Axes.polar(own)' : 'own'}
const toChart = (turn) => ({ axes, data: toData(turn), marks, parts })
const start = performance.now()
const chart = Chart.mount(document.getElementById('chart'), toChart(0))`

/** Bundles a page with one chart of `count` values. */
async function toPage(
  type: string,
  axis: string,
  count: number,
): Promise<Site.Page> {
  const code = `${toCode(type, axis)}
const settle = () => document.querySelector('#chart svg').getBoundingClientRect()
settle()
window.first = performance.now() - start
window.whole = performance.now()
function toData(turn) {
  return Array.from({ length: ${count} }, (_, i) => ({
    at: new Date(Date.UTC(2020, 0, 1) + i * 864e5).toISOString().slice(0, 10),
    value: Math.round(1000 * (50 + 30 * Math.sin(i / 50 + turn) + 10 * Math.sin(i * 1.7))) / 1000,
  }))
}
window.redraw = async () => {
  const times = []
  for (let turn = 1; turn <= ${drawings}; turn++) {
    const next = toChart(turn)
    const start = performance.now()
    chart.update(next)
    settle()
    times.push(performance.now() - start)
  }
  return times
}
window.isReady = true`
  const { path } = await Bundle.bundle({ code, name: `speed-${type}-${count}` })
  const body = `<div id="chart" style="width:640px"></div>
<script type="module" src="${path}"></script>`
  return { body }
}

const share = (values: readonly number[], at: number) =>
  [...values].sort((a, b) => a - b)[Math.floor((values.length - 1) * at)] ?? 0

type Host = { first: number; redraw: () => Promise<number[]>; whole: number }

async function measure(browser: Browser, address: string) {
  const firsts: number[] = []
  const wholes: number[] = []
  let redraws: readonly number[] = []
  for (let visit = 0; visit < visits; visit++) {
    // A new context has an empty cache.
    const context = await browser.newContext({
      viewport: { height: 800, width: 688 },
    })
    const page = await context.newPage()
    await page.goto(address)
    await page.waitForFunction(() => 'isReady' in window)
    const { first, whole } = await page.evaluate(() => {
      const { first, whole } = window as unknown as Host
      return { first, whole }
    })
    firsts.push(first)
    wholes.push(whole)
    if (visit === visits - 1)
      redraws = await page.evaluate(() => (window as unknown as Host).redraw())
    await context.close()
  }
  return { firsts, redraws, wholes }
}

Package.install()
const site = await Site.start()
const browser = await chromium.launch({
  args: ['--enable-precise-memory-info'],
})
console.log(`Chromium ${browser.version()}, ${os.cpus()[0]?.model}`)
console.log(
  `${visits} visits with an empty cache, and ${drawings} drawings of new data`,
)
console.log(
  'Milliseconds as median and p95. "Page" starts with the navigation.',
)
console.log('chart               first         page          redraw')
for (const [type, axis, count] of [
  ['bar', 'category', 12],
  ['line', 'time', 100],
  ['line', 'time', 1_000],
  ['bar', 'category', 2_000],
  ['line', 'time', 5_000],
  ['polarBar', 'category', 2_000],
] as const) {
  const address = site.add(await toPage(type, axis, count))
  const { firsts, redraws, wholes } = await measure(browser, address)
  const cells = [firsts, wholes, redraws].map((times) =>
    [0.5, 0.95]
      .map((at) => share(times, at).toFixed(1))
      .join(' / ')
      .padEnd(14),
  )
  console.log(`${type} of ${count}`.padEnd(20) + cells.join(''))
}
await browser.close()
await site.stop()

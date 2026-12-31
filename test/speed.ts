// Compares the speed of the two implementations in Chromium. Run `bun test/speed.ts` after a build.
// Both draw the same charts with a tooltip, and without motion. Vite bundles each page as for a
// release. The site runs on this machine, so the time of a real network comes on top.

import * as os from 'node:os'
import * as path from 'node:path'
import { type Browser, chromium } from 'playwright'
import * as Bundle from './bundle.js'
import * as Package from './package.js'
import * as Site from './site.js'

const visits = 30
const drawings = 200

const typescript = path.join(Package.root, 'dist/typescript/dist')

/** Returns code that draws a chart, and a function that draws the next one. */
const hosts = {
  Blood: (type: string, axis: string) => `
import { mount } from '@wevm/sanguine'
const toChart = (turn) => ({
  axes: { x: { type: '${axis}' } }, data: toData(turn), marks: [{ type: '${type}', x: 'at', y: 'value' }],
})
const start = performance.now()
const chart = mount(document.getElementById('chart'), toChart(0), { motion: false })
await chart.ready`,
  TypeScript: (type: string, axis: string) => `
import { ${type}, band, keys, mount, ruleCursor, time, tooltip } from '${typescript}/index.js'
const parts = { ${type === 'line' ? 'cursor: ruleCursor(), ' : ''}keys: keys(), tooltip: tooltip() }
const marks = [${type}({ x: 'at', y: 'value' })]
const axes = { x: { scale: ${axis === 'time' ? 'time' : 'band'} } }
const toChart = (turn) => ({ ...parts, axes, data: toData(turn), marks })
const start = performance.now()
const chart = mount(document.getElementById('chart'), toChart(0))`,
} as const

/** Bundles a page with one chart of `count` values. */
async function toPage(
  host: keyof typeof hosts, type: string, axis: string, count: number,
): Promise<Site.Page> {
  const code = `${hosts[host](type, axis)}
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
    await chart.update(next)
    settle()
    times.push(performance.now() - start)
  }
  return times
}
window.isReady = true`
  const { path } = await Bundle.bundle({ code, name: `speed-${host}-${type}-${count}` })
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
    const context = await browser.newContext({ viewport: { height: 800, width: 688 } })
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
const browser = await chromium.launch({ args: ['--enable-precise-memory-info'] })
console.log(`Chromium ${browser.version()}, ${os.cpus()[0]?.model}`)
console.log(`${visits} visits with an empty cache, and ${drawings} drawings of new data`)
console.log('Milliseconds as median and p95. "Page" starts with the navigation.')
console.log('chart             host        first         page          redraw')
for (const [type, axis, count] of [
  ['bar', 'category', 12],
  ['line', 'time', 100],
  ['line', 'time', 1_000],
] as const)
  for (const host of ['Blood', 'TypeScript'] as const) {
    const { firsts, redraws, wholes } = await measure(
      browser, site.add(await toPage(host, type, axis, count)),
    )
    const cells = [firsts, wholes, redraws].map((times) =>
      [0.5, 0.95].map((at) => share(times, at).toFixed(1)).join(' / ').padEnd(14),
    )
    console.log(`${type} of ${count}`.padEnd(18) + host.padEnd(12) + cells.join(''))
  }
await browser.close()
await site.stop()

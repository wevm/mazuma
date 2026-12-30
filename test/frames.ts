// Measures the frames of a zoom gesture in Chromium. Run `bun test/frames.ts` after a build.
// The gesture drags the window of the brush across the data, one step for each frame.

import * as os from 'node:os'
import { chromium, type Page } from 'playwright'
import * as Package from './package.js'
import * as Site from './site.js'

const steps = 120

/** Returns a page with one line of `count` points. `share` is the visible part of them. */
function toPage(count: number, share: number, isTime: boolean): Site.Page {
  const script = `
import { mount } from '@wevm/sanguine'
const data = Array.from({ length: ${count} }, (_, i) => ({
  at: ${isTime} ? new Date(Date.UTC(2020, 0, 1) + i * 36e5).toISOString() : i,
  value: Math.round(1000 * (50 + 30 * Math.sin(i / 50) + 10 * Math.sin(i * 1.7))) / 1000,
}))
const chart = mount(document.getElementById('chart'), {
  data,
  height: 400,
  marks: [{ type: 'line', x: 'at', y: 'value' }],
  zoom: { brush: true, range: [data[0].at, data[Math.round(${count} * ${share}) - 1].at] },
})
await chart.ready
const { requestAnimationFrame } = window
window.times = []
window.requestAnimationFrame = (run) => requestAnimationFrame((now) => {
  const start = performance.now()
  run(now)
  // The layout belongs to the frame, and the browser would do it after the script.
  document.querySelector('.sanguine>svg').getBoundingClientRect()
  window.times.push(performance.now() - start)
})
window.isReady = true`
  return { body: '<div id="chart" style="width:640px"></div>', script }
}

const share = (values: readonly number[], at: number) =>
  [...values].sort((a, b) => a - b)[Math.floor((values.length - 1) * at)] ?? 0

/** Drags the window, and returns the time of each frame in milliseconds. */
async function measure(page: Page): Promise<readonly number[]> {
  const grips = page.locator('.sg-grip')
  const [first, last] = [await grips.first().boundingBox(), await grips.last().boundingBox()]
  if (!first || !last) throw new Error('The chart has no brush.')
  const x = (first.x + last.x + 44) / 2
  const y = first.y + 22
  await page.mouse.move(x, y)
  await page.mouse.down()
  // The first frame packs the rows. It comes once for each chart.
  await page.mouse.move(x + 1, y)
  await page.waitForTimeout(300)
  await page.evaluate(() => {
    ;(window as unknown as { times: number[] }).times.length = 0
  })
  for (let step = 1; step <= steps; step++) {
    await page.mouse.move(x + 1 + (step % 60) * 3, y)
    await page.evaluate(() => new Promise(requestAnimationFrame))
  }
  await page.mouse.up()
  return page.evaluate(() => (window as unknown as { times: number[] }).times)
}

Package.install()
const site = await Site.start()
const browser = await chromium.launch()
console.log(`${browser.version()}, ${os.cpus()[0]?.model}, ${steps} moves of the pointer`)
console.log('points  axis    visible  frames  median ms  p95 ms')
for (const count of [1_000, 10_000])
  for (const isTime of [false, true])
    for (const part of [0.1, 0.5]) {
      const page = await browser.newPage({ viewport: { height: 800, width: 688 } })
      await page.goto(site.add(toPage(count, part, isTime)))
      await page.waitForFunction(() => 'isReady' in window)
      const times = (await measure(page)).filter((time) => time > 0.2)
      const cells = [
        String(count).padEnd(8),
        (isTime ? 'time' : 'number').padEnd(8),
        `${part * 100}%`.padEnd(9),
        String(times.length).padEnd(8),
        share(times, 0.5).toFixed(1).padEnd(11),
        share(times, 0.95).toFixed(1),
      ]
      console.log(cells.join(''))
      await page.close()
    }
await browser.close()
await site.stop()

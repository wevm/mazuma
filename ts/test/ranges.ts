// Measures the frames of a zoom in Chromium. Run `bun test/ranges.ts`. The
// gesture drags the window of the brush across a line, one step for each frame.

import * as os from 'node:os'
import { chromium, type Page } from 'playwright'
import * as Bundle from './bundle.js'
import * as Package from './package.js'
import * as Site from './site.js'

const steps = 120

/** Returns code that draws `data` with the range `range` and with a brush. */
const toCode = (
  axis: string,
) => `Chart.mount(document.getElementById('chart'), {
  axes: Axes.zoom({ brush: Control.brush, range }, { x: { scale: Scale.${axis} } }),
  data, height: 400, marks: [Line.create({ x: 'at', y: 'value' })],
  parts: [Tooltip.create(), RuleCursor.create(), Explore.create([]), Keys.create()],
})`

/** Records the time of each frame in milliseconds, with its layout. */
const recorder = `
const { requestAnimationFrame } = window
window.times = []
window.requestAnimationFrame = (run) => requestAnimationFrame((now) => {
  const start = performance.now()
  run(now)
  // The layout belongs to the frame, and the browser would do it after the script.
  document.querySelector('#chart svg').getBoundingClientRect()
  window.times.push(performance.now() - start)
})
window.isReady = true`

/**
 * Returns a page with one line of `count` points. `share` is the visible part
 * of them.
 */
async function toPage(
  axis: string,
  count: number,
  share: number,
): Promise<Site.Page> {
  const code = `import { Axes, Chart, Control, Explore, Keys, Line, RuleCursor, Scale, Tooltip }
  from '${Package.name}'
const data = Array.from({ length: ${count} }, (_, i) => ({
  at: ${axis === 'time'} ? new Date(Date.UTC(2020, 0, 1) + i * 36e5).toISOString() : i,
  value: Math.round(1000 * (50 + 30 * Math.sin(i / 50) + 10 * Math.sin(i * 1.7))) / 1000,
}))
const range = [data[0].at, data[Math.round(${count * share}) - 1].at]
${toCode(axis)}
${recorder}`
  const bundle = await Bundle.bundle({
    code,
    name: `ranges-${axis}-${count}-${share}`,
  })
  return {
    body: `<div id="chart" style="width:640px"></div><script type="module" src="${bundle.path}">
</script>`,
  }
}

const quantile = (values: readonly number[], at: number) =>
  [...values].sort((a, b) => a - b)[Math.floor((values.length - 1) * at)] ?? 0

type Host = { times: number[] }

/**
 * Drags the window, and returns the time of the first frame and of the others
 * in milliseconds.
 */
async function measure(
  page: Page,
): Promise<readonly [first: number, times: readonly number[]]> {
  const grips = page.locator('[role=slider]')
  const boxes = [
    await grips.first().boundingBox(),
    await grips.last().boundingBox(),
  ]
  const [left, right] = boxes.map((box) => box!.x + box!.width / 2) as [
    number,
    number,
  ]
  const y = boxes[0]!.y + boxes[0]!.height / 2
  const x = (left + right) / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  // The first frame reads the rows. It comes once for each gesture.
  await page.mouse.move(x + 1, y)
  await page.waitForTimeout(300)
  const starts = await page.evaluate(() =>
    (window as unknown as Host).times.splice(0),
  )
  for (let step = 1; step <= steps; step++) {
    await page.mouse.move(x + 1 + (step % 60) * 3, y)
    await page.evaluate(() => new Promise(requestAnimationFrame))
  }
  const times = await page.evaluate(() => (window as unknown as Host).times)
  await page.mouse.up()
  return [Math.max(...starts), times.filter((time) => time > 0.2)]
}

Package.install()
const site = await Site.start()
const browser = await chromium.launch()
console.log(
  `${browser.version()}, ${os.cpus()[0]?.model}, ${steps} moves of the pointer`,
)
console.log('points  axis    visible  frames  first ms  median ms  p95 ms')
for (const count of [1_000, 10_000])
  for (const axis of ['linear', 'time'])
    for (const share of [0.1, 0.5]) {
      const page = await browser.newPage({
        viewport: { height: 800, width: 688 },
      })
      await page.goto(site.add(await toPage(axis, count, share)))
      await page.waitForFunction(() => 'isReady' in window)
      const [first, times] = await measure(page)
      const cells = [
        String(count).padEnd(8),
        axis.padEnd(8),
        `${share * 100}%`.padEnd(9),
        String(times.length).padEnd(8),
        first.toFixed(1).padEnd(10),
        quantile(times, 0.5).toFixed(1).padEnd(11),
        quantile(times, 0.95).toFixed(1),
      ]
      console.log(cells.join(''))
      await page.close()
    }
await browser.close()
await site.stop()

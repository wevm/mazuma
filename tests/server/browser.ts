// Opens images of the native server in three browsers. The headers block scripts, and they must not
// block the colors of a chart.
//
// Run `bun tests/server/browser.ts` after `blood build sanguine.cli.main --release -o
// dist/sanguine`.

import * as fs from 'node:fs'
import * as playwright from 'playwright'
import * as Hosts from './hosts.js'
import { encode } from './requests.js'

const chart = `{"title":"Sales","data":[{"month":"Jan","sales":4},{"month":"Feb","sales":7}],
"marks":[{"type":"bar","x":"month","y":"sales"}]}`
const image = encode(chart)

fs.mkdirSync(Hosts.app, { recursive: true })
const server = await Hosts.startNative()
const page = Bun.serve({
  fetch: () =>
    new Response(`<!doctype html><img alt="Sales" src="${server.address}${image}">`, {
      headers: { 'content-type': 'text/html' },
    }),
  hostname: '127.0.0.1',
  port: 0,
})

let failures = 0
for (const name of ['chromium', 'firefox', 'webkit'] as const) {
  const browser = await playwright[name].launch()
  const problems: string[] = []
  const colors: string[] = []
  for (const colorScheme of ['light', 'dark'] as const) {
    const tab = await browser.newPage({ colorScheme })
    tab.on('console', (message) => {
      // Firefox asks for an icon of the site, and the headers block it.
      if (!message.text().includes('favicon.ico')) problems.push(message.text())
    })
    await tab.goto(`${server.address}${image}`)
    const title = tab.locator('text', { hasText: 'Sales' })
    colors.push(await title.evaluate((element) => getComputedStyle(element).fill))
    await tab.close()
  }
  if (new Set(colors).size !== 2) problems.push(`the title has the colors ${colors.join(' and ')}`)

  const tab = await browser.newPage()
  await tab.goto(`http://127.0.0.1:${page.port}`)
  const width = await tab
    .locator('img')
    .evaluate((element: HTMLImageElement) => element.naturalWidth)
  if (width !== 640) problems.push(`the image in a page is ${width} pixels wide`)
  // The same headers stop a script that is not in the page itself.
  await tab.goto(`${server.address}${image}`)
  const isBlocked = await tab.evaluate(() => {
    const script = document.createElementNS('http://www.w3.org/2000/svg', 'script')
    script.textContent = 'document.documentElement.setAttribute("data-ran", "yes")'
    document.documentElement.append(script)
    return document.documentElement.getAttribute('data-ran') === null
  })
  if (!isBlocked) problems.push('a script runs in the image')
  await browser.close()

  const result = problems.length > 0 ? 'FAIL' : 'ok'
  console.log(`${result} ${name}: an image keeps its colors, and runs no script`)
  for (const problem of problems) console.log(`  ${problem}`)
  if (problems.length > 0) failures += 1
}
await page.stop(true)
await server.stop()
console.log(`${failures} failures.`)
process.exit(failures > 0 ? 1 : 0)

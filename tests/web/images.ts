// Compares the tooltip of the packed library with approved images, in light and dark, at the
// width of a desktop and of a phone.
//
// Run `bun tests/web/images.ts` after `bun run build` in `bindings/ts`. Add `--approve` to
// replace the approved images.

import * as fs from 'node:fs'
import * as path from 'node:path'
import { chromium } from 'playwright'
import * as Pixels from '../images/pixels.js'
import * as Charts from './charts.js'
import { app, install, root } from './install.js'
import * as Server from './server.js'

const library: typeof import('@wevm/sanguine') = await import(
  path.join(install(), 'dist/index.js')
)
const approved = path.join(import.meta.dir, 'approved')
const output = path.join(root, 'dist/images')
const names = ['daily', 'heatmap', 'level', 'lines', 'monthly', 'scatter', 'stacked', 'two-axes']
const style = `${Pixels.fontStyle()}.sanguine *{font-family:Test!important}`

const pages: Record<string, Server.Page> = {}
for (const item of Charts.cases) {
  if (!names.includes(item.name)) continue
  const chart = Charts.read(item)
  pages[`/desktop/${item.name}`] = { ...Server.fromServer(library, chart), style }
  pages[`/phone/${item.name}`] = { ...Server.fromBrowser(chart), style }
}

// A theme picks its fonts, so these pages have a file for each of them.
const themedStyle = Pixels.themeFonts()
for (const theme of ['blueprint', 'ink', 'soft'] as const)
  for (const item of Charts.cases.filter((item) => ['lines', 'stacked'].includes(item.name))) {
    const page = Server.fromServer(library, { ...Charts.read(item), theme })
    const body = Pixels.pinFonts(page.body)
    pages[`/desktop/${theme}-${item.name}`] = { ...page, body, style: themedStyle }
  }

const approve = process.argv.includes('--approve')
const server = Server.start(app, pages)
const browser = await chromium.launch()
const canvas = await browser.newPage()
fs.mkdirSync(output, { recursive: true })
let failures = 0

for (const [address, width] of Object.keys(pages).map((address) => {
  return [address, address.startsWith('/phone') ? 390 : 688] as const
}))
  for (const colorScheme of ['light', 'dark'] as const) {
    const viewport = { height: 600, width }
    const page = await browser.newPage({ colorScheme, deviceScaleFactor: 2, viewport })
    await page.goto(new URL(address, server.url).href, { waitUntil: 'networkidle' })
    // The tooltip can be the first text in a font, and its width decides its place.
    await page.evaluate(() => Promise.all([...document.fonts].map((font) => font.load())))
    const box = await page.locator('.sanguine').boundingBox()
    if (!box) throw new Error(`${address} holds no chart.`)
    await page.mouse.move(box.x + box.width * 0.42, box.y + box.height * 0.6)
    await page.waitForTimeout(400)
    const clip = { height: box.height + 48, width, x: 0, y: 0 }
    const image = await page.screenshot({ clip })
    await page.close()

    const name = `${address.slice(1).replace('/', '-')}-${colorScheme}.png`
    const file = path.join(approved, name)
    if (approve) {
      fs.mkdirSync(approved, { recursive: true })
      fs.writeFileSync(file, image)
      continue
    }
    const known = fs.existsSync(file) ? fs.readFileSync(file) : undefined
    const share = known ? await Pixels.compare(canvas, { a: image, b: known }) : 1
    const passed = share <= Pixels.shareLimit
    if (!passed) fs.writeFileSync(path.join(output, `web-${name}`), image)
    if (!passed) failures += 1
    console.log(`${passed ? 'ok' : 'FAIL'} ${name} ${(share * 100).toFixed(3)}% of pixels differ`)
  }

await browser.close()
await server.stop()
if (failures > 0) console.error(`${failures} images differ. dist/images holds the new ones.`)
process.exit(failures > 0 ? 1 : 0)

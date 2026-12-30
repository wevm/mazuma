// Draws each chart with the built command line, and compares a render with an approved image.
// Run `bun tests/images/compare.ts`. Add `--approve` to replace the approved images.

import * as fs from 'node:fs'
import * as path from 'node:path'
import { chromium, type Page } from 'playwright'

const root = path.join(import.meta.dir, '../..')
const folder = import.meta.dir
const output = path.join(root, 'dist/images')

// A pixel differs when one channel moves by more than this. Smaller moves come from antialiasing.
const channelLimit = 32
// The largest share of pixels that may differ.
const shareLimit = 0.0005

type Case = { readonly name: string; readonly args: readonly string[] }

const cases: readonly Case[] = JSON.parse(fs.readFileSync(path.join(folder, 'cases.json'), 'utf8'))

function draw(args: readonly string[], appearance: string): string {
  const binary = path.join(root, 'dist/sanguine')
  const command = [binary, 'draw', ...args, '--appearance', appearance]
  const result = Bun.spawnSync(command, { cwd: path.join(folder, 'charts') })
  if (result.exitCode !== 0) throw new Error(result.stdout.toString() + result.stderr.toString())
  return result.stdout.toString()
}

/** Renders with one font file. System fonts differ between machines. */
async function render(page: Page, svg: string): Promise<Buffer> {
  const fonts = [400, 600, 700].map((weight) => {
    const file = `node_modules/@fontsource/inter/files/inter-latin-${weight}-normal.woff2`
    const data = fs.readFileSync(path.join(root, file)).toString('base64')
    const source = `url(data:font/woff2;base64,${data})`
    return `@font-face{font-family:Test;font-weight:${weight};src:${source}}`
  })
  const style = `${fonts.join('')}body{margin:0}svg{display:block}svg,text{font-family:Test}`
  await page.setContent(`<style>${style}</style>${svg}`)
  await page.evaluate(() => document.fonts.ready)
  return page.locator('svg').screenshot({ omitBackground: true })
}

/** Returns the share of pixels that differ, or 1 when the sizes differ. */
async function compare(page: Page, images: { a: Buffer; b: Buffer }): Promise<number> {
  const sources = [images.a, images.b].map((image) => image.toString('base64'))
  return page.evaluate(
    async (options) => {
      const [a, b] = await Promise.all(
        options.sources.map(async (source) => {
          const image = new Image()
          image.src = `data:image/png;base64,${source}`
          await image.decode()
          const canvas = new OffscreenCanvas(image.width, image.height)
          const context = canvas.getContext('2d')
          if (!context) throw new Error('The browser has no canvas.')
          context.drawImage(image, 0, 0)
          return context.getImageData(0, 0, image.width, image.height)
        }),
      )
      if (!a || !b || a.width !== b.width || a.height !== b.height) return 1
      let count = 0
      for (let at = 0; at < a.data.length; at += 4) {
        const pixels = [a.data, b.data].map((data) => data.subarray(at, at + 4))
        const moves = [0, 1, 2, 3].map((i) => (pixels[0]?.[i] ?? 0) - (pixels[1]?.[i] ?? 0))
        if (moves.some((move) => Math.abs(move) > options.channelLimit)) count += 1
      }
      return count / (a.width * a.height)
    },
    { channelLimit, sources },
  )
}

const approve = process.argv.includes('--approve')
const browser = await chromium.launch()
const page = await browser.newPage({ deviceScaleFactor: 2, viewport: { height: 900, width: 900 } })
fs.mkdirSync(output, { recursive: true })
let failures = 0

for (const item of cases)
  for (const appearance of ['light', 'dark']) {
    const name = `${item.name}-${appearance}.png`
    const image = await render(page, draw(item.args, appearance))
    const approved = path.join(folder, 'approved', name)
    if (approve) {
      fs.writeFileSync(approved, image)
      continue
    }

    const share = fs.existsSync(approved)
      ? await compare(page, { a: image, b: fs.readFileSync(approved) })
      : 1
    const passed = share <= shareLimit
    if (!passed) fs.writeFileSync(path.join(output, name), image)
    if (!passed) failures += 1
    console.log(`${passed ? 'ok' : 'FAIL'} ${name} ${(share * 100).toFixed(3)}% of pixels differ`)
  }

await browser.close()
if (failures > 0) {
  console.error(`${failures} images differ. dist/images holds the new ones.`)
  process.exit(1)
}

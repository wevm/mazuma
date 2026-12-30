// Compares the paint of Recharts examples with pictures of the originals. The converted charts have
// the same data, plot, and ranges, and `repaint.ts` adds the colors, textures, layers, and shapes.
//
// Run `bun tests/recharts/paint.ts` after `bun run build` in `bindings/ts`. Add a part of a name to
// see only those charts.

import * as fs from 'node:fs'
import * as path from 'node:path'
import { chromium, type Page } from 'playwright'
import type { Chart } from '@wevm/sanguine'
import { install, root } from '../web/install.js'
import * as Convert from './convert.js'
import { repaint, repaints } from './repaint.js'

// Each pixel needs its color within this distance in the other picture, in pixels.
const reach = 1
// A channel can move by this much. Antialiasing rounds in another way for each path.
const channelLimit = 64
// The largest share of the painted pixels that can differ.
const shareLimit = 0.005

const library: typeof import('@wevm/sanguine') = await import(path.join(install(), 'dist/index.js'))
const output = path.join(root, 'dist/images')

/** Returns the share of the painted pixels without a partner, in both directions. */
function compare(page: Page, images: readonly Buffer[]): Promise<number> {
  const sources = images.map((image) => image.toString('base64'))
  return page.evaluate(
    async (options) => {
      const [a, b] = await Promise.all(
        options.sources.map(async (source) => {
          const image = new Image()
          image.src = `data:image/png;base64,${source}`
          await image.decode()
          const canvas = new OffscreenCanvas(image.width, image.height)
          const context = canvas.getContext('2d')!
          context.drawImage(image, 0, 0)
          return context.getImageData(0, 0, image.width, image.height)
        }),
      )
      // A picture of 184.7 pixels can have 185 or 186 rows.
      if (!a || !b || a.width !== b.width || Math.abs(a.height - b.height) > 1) return 1
      let painted = 0
      let missed = 0
      for (const [from, to] of [[a, b], [b, a]] as const)
        for (let y = 0; y < from.height; y++)
          for (let x = 0; x < from.width; x++) {
            const at = (y * from.width + x) * 4
            const color = [0, 1, 2].map((i) => from.data[at + i]!)
            if (color.every((value) => value > 250)) continue
            painted += 1
            // A soft edge has a color between the two sides of the edge.
            const low = [255, 255, 255]
            const high = [0, 0, 0]
            for (let dy = -options.reach; dy <= options.reach; dy++)
              for (let dx = -options.reach; dx <= options.reach; dx++)
                for (let i = 0; i < 3; i++) {
                  const near = to.data[((y + dy) * to.width + x + dx) * 4 + i] ?? 255
                  low[i] = Math.min(low[i]!, near)
                  high[i] = Math.max(high[i]!, near)
                }
            const { channelLimit } = options
            const isNear = (value: number, i: number) =>
              value >= low[i]! - channelLimit && value <= high[i]! + channelLimit
            if (!color.every(isNear)) missed += 1
          }
      return painted === 0 ? 1 : missed / painted
    },
    { channelLimit, reach, sources },
  )
}

const filter = process.argv[2] ?? ''
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { height: 900, width: 900 } })
fs.mkdirSync(output, { recursive: true })
let failures = 0
for (const name of Object.keys(repaints)) {
  if (!name.includes(filter)) continue
  const file = path.join(import.meta.dir, 'golden', `${name}.json`)
  const recorded: Convert.Chart = JSON.parse(fs.readFileSync(file, 'utf8')).charts[0]
  const chart = repaint(name, Convert.convert(recorded) as Chart, recorded)
  const svg = library.render(chart, { appearance: 'light' })
  await page.setContent(`<style>body{margin:0}svg{display:block}</style>${svg}`)
  const image = await page.locator('body>svg').screenshot()
  const known = fs.readFileSync(path.join(import.meta.dir, 'pictures', `${name}.png`))
  const share = await compare(page, [image, known])
  const isEqual = share <= shareLimit
  if (!isEqual) failures += 1
  if (!isEqual) fs.writeFileSync(path.join(output, `recharts-${name}.png`), image)
  const result = isEqual ? 'ok' : 'FAIL'
  console.log(`${result} ${name} ${(share * 100).toFixed(2)}% of the paint differs`)
}
await browser.close()
console.log(`${Object.keys(repaints).length} examples, ${failures} failures.`)
process.exit(failures > 0 ? 1 : 0)

// Draws each chart with the built command line, and compares a render with an approved image.
// Run `bun tests/images/compare.ts`. Add `--approve` to replace the approved images, and
// `--only ink` at the end to pick the cases whose names start with `ink`.

import * as fs from 'node:fs'
import * as path from 'node:path'
import { chromium, type Page } from 'playwright'
import * as Pixels from './pixels.js'

const root = path.join(import.meta.dir, '../..')
const folder = import.meta.dir
const output = path.join(root, 'dist/images')

type Case = { readonly name: string; readonly args: readonly string[] }

const cases: readonly Case[] = JSON.parse(fs.readFileSync(path.join(folder, 'cases.json'), 'utf8'))

function draw(args: readonly string[], appearance: string): string {
  const binary = path.join(root, 'dist/sanguine')
  const command = [binary, 'draw', ...args, '--appearance', appearance]
  const result = Bun.spawnSync(command, { cwd: path.join(folder, 'charts') })
  if (result.exitCode !== 0) throw new Error(result.stdout.toString() + result.stderr.toString())
  return result.stdout.toString()
}

/** Renders with font files. System fonts differ between machines. */
async function render(page: Page, svg: string, isThemed: boolean): Promise<Buffer> {
  const base = 'body{margin:0}svg{display:block}'
  const plain = `${Pixels.fontStyle()}${base}svg,text{font-family:Test}`
  const style = isThemed ? `${Pixels.themeFonts()}${base}` : plain
  await page.setContent(`<style>${style}</style>${Pixels.pinFonts(svg)}`)
  await page.evaluate(() => document.fonts.ready)
  return page.locator('svg').screenshot({ omitBackground: true })
}

const approve = process.argv.includes('--approve')
const only = process.argv.includes('--only') ? (process.argv.at(-1) ?? '') : ''
const browser = await chromium.launch()
const page = await browser.newPage({ deviceScaleFactor: 2, viewport: { height: 900, width: 900 } })
fs.mkdirSync(output, { recursive: true })
let failures = 0

for (const item of cases.filter((item) => item.name.startsWith(only)))
  for (const appearance of ['light', 'dark']) {
    const name = `${item.name}-${appearance}.png`
    const isThemed = item.args.includes('--theme')
    const image = await render(page, draw(item.args, appearance), isThemed)
    const approved = path.join(folder, 'approved', name)
    if (approve) {
      fs.writeFileSync(approved, image)
      continue
    }

    const share = fs.existsSync(approved)
      ? await Pixels.compare(page, { a: image, b: fs.readFileSync(approved) })
      : 1
    const passed = share <= Pixels.shareLimit
    if (!passed) fs.writeFileSync(path.join(output, name), image)
    if (!passed) failures += 1
    console.log(`${passed ? 'ok' : 'FAIL'} ${name} ${(share * 100).toFixed(3)}% of pixels differ`)
  }

await browser.close()
if (failures > 0) {
  console.error(`${failures} images differ. dist/images holds the new ones.`)
  process.exit(1)
}

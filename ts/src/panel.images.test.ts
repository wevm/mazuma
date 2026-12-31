import * as fs from 'node:fs'
import * as path from 'node:path'
import * as esbuild from 'esbuild'
import { describe, expect } from 'vitest'
import * as Browsers from '../../test/browsers.js'
import * as Charts from '../../test/charts.js'
import * as Fonts from '../../test/fonts.js'
import * as Images from '../../test/images.js'
import { root } from '../../test/package.js'
import * as Png from '../../test/png.js'
import { open } from '../../test/typescript_file.js'

const { test } = Browsers

/** The approved pictures of the package in WebAssembly. Both draw the same tooltip. */
const approved = path.join(root, 'bindings/ts/src/internal/panel.images')
const style = `${Fonts.rules()}main *{font-family:Test!important}`

/** Writes a page with a chart file. */
function toPage(name: string) {
  const { width, ...chart } = Charts.read(Charts.pick([name])[0]!)
  const { outputFiles } = esbuild.buildSync({
    bundle: true,
    format: 'esm',
    stdin: {
      contents: `import { mount } from '#sanguine'
        import { fromJson } from '#sanguine/json'
        mount(document.querySelector('main'), fromJson(${JSON.stringify(chart)}))`,
      resolveDir: root,
    },
    write: false,
  })
  // A chart on a page has the width of its element.
  const limit = width ? `main{max-width:${width}px}` : ''
  return { body: '<main></main>', script: outputFiles[0]!.text, style: style + limit }
}

const isDrawn = (name: string) => !!open(Charts.read(Charts.pick([name])[0]!))

const names = [
  'daily', 'donut', 'flow', 'funnel', 'heatmap', 'level', 'lines', 'monthly', 'radar', 'rings',
  'rose', 'scatter', 'stacked', 'sunburst', 'treemap', 'two-axes',
]
const cases = names.filter(isDrawn).flatMap((name) => {
  const isFluid = !Charts.read(Charts.pick([name])[0]!).width
  // The other package makes a chart with a width smaller, and this one draws it again.
  const widths = isFluid ? [688, 390] : [688]
  return widths.map((width) => (
    { file: `${width > 400 ? 'desktop' : 'phone'}-${name}`, name, width }
  ))
})
const own = ['own-donut', 'own-theme'].filter(isDrawn).map((name) => (
  { file: `desktop-${name}`, name, width: 688 }
))

describe.concurrent.each([...cases, ...own])(
  '$file',
  ({ file, name, width }) => {
    test.for(['light', 'dark'] as const)('it has its look in %s', async (look, { visit }) => {
      const { page } = await visit('chromium', toPage(name), {
        colorScheme: look, deviceScaleFactor: 2, reducedMotion: 'reduce',
        viewport: { height: 600, width },
      })
      // The panel can be the first text in a font, and its width decides its place.
      await Fonts.load(page)
      const box = (await page.locator('main>div').boundingBox())!
      await page.mouse.move(box.x + box.width * 0.42, box.y + box.height * 0.6)
      await page.waitForFunction(() => document.querySelector('main>div>div')!.textContent)
      await page.evaluate(() =>
        Promise.allSettled(document.getAnimations().map((animation) => animation.finished)),
      )
      const image = await page.screenshot({
        clip: { height: box.height + 48, width, x: 0, y: 0 },
      })
      const known = fs.readFileSync(path.join(approved, `${file}-${look}.png`))
      const output = path.join(root, 'dist/images/typescript', `${file}-${look}.png`)
      fs.mkdirSync(path.dirname(output), { recursive: true })
      fs.writeFileSync(output, image)
      // A page rounds the place of a text in another way than the picture of the core.
      expect(Images.compare(Png.read(image), Png.read(known))).toBeLessThan(0.0006)
    })
  },
)

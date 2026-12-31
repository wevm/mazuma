import { describe, expect } from 'vitest'
import * as Browsers from '../../../../test/browsers.js'
import * as Charts from '../../../../test/charts.js'
import * as Fonts from '../../../../test/fonts.js'
import * as Reader from '../../../../test/reader.js'
import * as Site from '../../../../test/site.js'

const { test } = Browsers
const appearances = ['light', 'dark'] as const
const plain = `${Fonts.rules()}.sanguine *{font-family:Test!important}`

const rounds = ['donut', 'flow', 'funnel', 'radar', 'rings', 'rose', 'sunburst', 'treemap']
const cases = [
  ...['daily', 'heatmap', 'level', 'lines', 'monthly', 'scatter', 'stacked', 'two-axes'].flatMap(
    (name) => {
      const chart = Charts.read(Charts.pick([name])[0]!)
      return [
        { name: `desktop-${name}`, page: { ...Site.fromServer(chart), style: plain }, width: 688 },
        { name: `phone-${name}`, page: { ...Site.fromBrowser(chart), style: plain }, width: 390 },
      ]
    },
  ),
  ...rounds.flatMap((name) => {
    const chart = Charts.read(Charts.pick([name])[0]!)
    return [
      { name: `desktop-${name}`, page: { ...Site.fromServer(chart), style: plain }, width: 688 },
      { name: `phone-${name}`, page: { ...Site.fromBrowser(chart), style: plain }, width: 390 },
    ]
  }),
  ...Charts.pick(['own-theme', 'own-donut']).map((item) => {
    const page = { ...Site.fromServer(Charts.read(item)), style: plain }
    return { name: `desktop-${item.name}`, page, width: 688 }
  }),
]

describe.concurrent.each(cases)('$name', (item) => {
  test.for(appearances)('the tooltip has its look in %s', async (colorScheme, { visit }) => {
    const { page } = await visit('chromium', item.page, {
      colorScheme,
      deviceScaleFactor: 2,
      viewport: { height: 600, width: item.width },
    })
    // The tooltip can be the first text in a font, and its width decides its place.
    await Fonts.load(page)
    await Reader.point(page, 0.42)
    await Reader.settles(page)

    const box = await page.locator('.sanguine').boundingBox()
    const clip = { height: box!.height + 48, width: item.width, x: 0, y: 0 }
    expect(await page.screenshot({ clip })).toMatchImage(`${item.name}-${colorScheme}`)
  })
})

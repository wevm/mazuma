import * as fs from 'node:fs'
import * as path from 'node:path'
import { type Chart, render } from '@wevm/sanguine'
import { describe, expect } from 'vitest'
import * as Browsers from '../../test/browsers.js'
import * as Images from '../../test/images.js'
import * as Png from '../../test/png.js'
import * as Recordings from '../../test/recharts/recordings.js'
import * as Charts from '../../test/recharts/round_charts.js'
import { paint } from '../../test/recharts/round_paint.js'

const { test } = Browsers
const folder = path.join(import.meta.dirname, 'paint.images')
const pictures = fs.readdirSync(folder).map((file) => path.basename(file, '.png'))

// The largest share of the painted pixels that can differ.
const shareLimit = 0.005

// The share of an example that stays above the limit.
const known: Readonly<Record<string, number>> = {
  // Its bars are lines of one pixel, and they lie 0.15 pixels from the ones of Recharts.
  Label__LabelRadialBarPositions: 0.01,
}

/** Returns the chart of a picture. The picture of a click shows a tree with one open branch. */
function read(name: string): Chart {
  const example = name.replace('__active', '')
  const recorded = Recordings.readRound(example)[0]!
  const chart = Charts.convert(example, recorded)[0]!
  const shown = name === 'TreeMap__NestedTreemap__active' ? Charts.openBranch(chart, 1) : chart
  return paint(name, shown as unknown as Chart, recorded)
}

describe.concurrent('paint', () => {
  test.for(pictures)('%s has the paint of Recharts', async (name, { open }) => {
    const page = await open('chromium', { viewport: { height: 900, width: 900 } })
    const svg = render(read(name), { appearance: 'light' })
    await page.setContent(`<style>body{margin:0}svg{display:block}</style>${svg}`)
    const image = Png.read(await page.locator('body>svg').screenshot())

    const expected = Png.read(fs.readFileSync(path.join(folder, `${name}.png`)))
    const share = Images.comparePaint(image, expected, { channelLimit: 64, reach: 1 })
    expect(share).toBeLessThanOrEqual(known[name] ?? shareLimit)
  })
})

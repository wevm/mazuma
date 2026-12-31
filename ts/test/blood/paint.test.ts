import * as fs from 'node:fs'
import * as path from 'node:path'
import { type Chart, render } from '@wevm/sanguine'
import { describe, expect } from 'vitest'
import * as Browsers from '../test/browsers.js'
import * as Images from '../test/images.js'
import * as Png from '../test/png.js'
import { convert } from '../test/recharts/convert.js'
import * as Recordings from '../test/recharts/recordings.js'
import { repaint, repaints } from '../test/recharts/repaint.js'

const { test } = Browsers

// The largest share of the painted pixels that can differ.
const shareLimit = 0.005

describe.concurrent('paint', () => {
  test.for(Object.keys(repaints))('%s has the paint of Recharts', async (name, { open }) => {
    const recorded = Recordings.read(name).charts[0]!
    const chart = repaint(name, convert(recorded) as Chart, recorded)
    const page = await open('chromium', { viewport: { height: 900, width: 900 } })
    const svg = render(chart, { appearance: 'light' })
    await page.setContent(`<style>body{margin:0}svg{display:block}</style>${svg}`)
    const image = Png.read(await page.locator('body>svg').screenshot())

    const known = fs.readFileSync(path.join(import.meta.dirname, `paint.images/${name}.png`))
    const share = Images.comparePaint(image, Png.read(known), { channelLimit: 64, reach: 1 })
    expect(share).toBeLessThanOrEqual(shareLimit)
  })
})

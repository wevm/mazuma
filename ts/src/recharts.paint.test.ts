// Compares the paint of the examples of Recharts with the pictures of their recordings.

import * as fs from 'node:fs'
import * as path from 'node:path'
import type { Chart as File } from '@wevm/sanguine'
import { describe, expect } from 'vitest'
import * as Browsers from '../../test/browsers.js'
import * as Images from '../../test/images.js'
import { root } from '../../test/package.js'
import * as Png from '../../test/png.js'
import { convert } from '../../test/recharts/convert.js'
import * as Recordings from '../../test/recharts/recordings.js'
import { repaint, repaints } from '../../test/recharts/repaint.js'
import * as Round from '../../test/recharts/round_charts.js'
import { paint } from '../../test/recharts/round_paint.js'
import { read } from '../../test/recharts/typescript_paint.js'
import { render } from '../../test/typescript.js'

const { test } = Browsers

/** The largest share of the painted pixels that can differ. */
const shareLimit = 0.005

const straight = path.join(root, 'src/paint.images')
const round = path.join(root, 'src/round/paint.images')

/** The charts with straight axes, and then the others. */
const examples: readonly (readonly [name: string, folder: string, read: () => File])[] = [
  ...Object.keys(repaints).map((name) => {
    const recorded = Recordings.read(name).charts[0]!
    return [name, straight, () => repaint(name, convert(recorded) as File, recorded)] as const
  }),
  ...fs.readdirSync(round).map((file) => {
    const name = path.basename(file, '.png')
    const example = name.replace('__active', '')
    const recorded = Recordings.readRound(example)[0]!
    return [name, round, () => {
      const chart = Round.convert(example, recorded)[0]!
      // The picture of a click shows a tree with one open branch.
      const isOpen = name === 'TreeMap__NestedTreemap__active'
      return paint(name, (isOpen ? Round.openBranch(chart, 1) : chart) as unknown as File, recorded)
    }] as const
  }),
]

describe.concurrent('paint', () => {
  test.for(examples)('%s has the paint of Recharts', async ([name, folder, make], { open }) => {
    const page = await open('chromium', { viewport: { height: 900, width: 900 } })
    const svg = render(read(make()), { appearance: 'light' })
    await page.setContent(`<style>body{margin:0}svg{display:block}</style>${svg}`)
    const image = Png.read(await page.locator('body>svg').screenshot())
    const known = Png.read(fs.readFileSync(path.join(folder, `${name}.png`)))
    const share = Images.comparePaint(image, known, { channelLimit: 64, reach: 1 })
    // Bars of one pixel lie 0.15 pixels from the ones of Recharts.
    const most = name === 'Label__LabelRadialBarPositions' ? shareLimit * 2 : shareLimit
    expect(share).toBeLessThanOrEqual(most)
  })
})

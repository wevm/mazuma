// Compares the paint of the examples of Recharts with the pictures of their
// recordings.
import * as fs from 'node:fs'
import * as path from 'node:path'
import { Chart } from '@wevm/sanguine'
import { describe, expect } from 'vite-plus/test'
import * as Browsers from '../test/browsers.js'
import type { Chart as File } from '../test/file.js'
import * as Images from '../test/images.js'
import { render as core } from '../test/oracle.js'
import * as Png from '../test/png.js'
import { convert } from '../test/recharts/convert.js'
import { read } from '../test/recharts/paint.js'
import * as Recordings from '../test/recharts/recordings.js'
import { repaint, repaints } from '../test/recharts/repaint.js'
import * as Round from '../test/recharts/round_charts.js'
import { paint } from '../test/recharts/round_paint.js'

const { test } = Browsers

/** The largest share of the painted pixels that can differ. */
const shareLimit = 0.005

const folder = path.join(import.meta.dirname, 'recharts.paint.images')

const pictures = fs
  .readdirSync(folder)
  .map((file) => path.basename(file, '.png'))

/** The charts with straight axes, and then the others. */
const examples: readonly (readonly [name: string, read: () => File])[] = [
  ...Object.keys(repaints).map((name) => {
    const recorded = Recordings.read(name).charts[0]!
    return [
      name,
      () => repaint(name, convert(recorded) as File, recorded),
    ] as const
  }),
  ...pictures
    .filter((name) => !repaints[name])
    .map((name) => {
      const example = name.replace('__active', '')
      const recorded = Recordings.readRound(example)[0]!
      return [
        name,
        () => {
          const chart = Round.convert(example, recorded)[0]!
          // The picture of a click shows a tree with one open branch.
          const isOpen = name === 'TreeMap__NestedTreemap__active'
          return paint(
            name,
            (isOpen ? Round.openBranch(chart, 1) : chart) as unknown as File,
            recorded,
          )
        },
      ] as const
    }),
]

describe.concurrent('paint', () => {
  test.for(examples)(
    '%s has the paint of Recharts',
    async ([name, make], { open }) => {
      const page = await open('chromium', {
        viewport: { height: 900, width: 900 },
      })
      const file = make()
      const svg = Chart.toSvg(read(file), { appearance: 'light' })
      // The core draws the same picture, unless a function of the example
      // paints a mark.
      const isPlain = file.marks.every(
        (mark) => !mark['shape'] && !mark['style'],
      )
      if (isPlain) expect(svg).toBe(core(file, { appearance: 'light' }))
      await page.setContent(
        `<style>body{margin:0}svg{display:block}</style>${svg}`,
      )
      const image = Png.read(await page.locator('body>svg').screenshot())
      const known = Png.read(fs.readFileSync(path.join(folder, `${name}.png`)))
      const share = Images.comparePaint(image, known, {
        channelLimit: 64,
        reach: 1,
      })
      // Bars of one pixel lie 0.15 pixels from the ones of Recharts.
      const most =
        name === 'Label__LabelRadialBarPositions' ? shareLimit * 2 : shareLimit
      expect(share).toBeLessThanOrEqual(most)
    },
  )
})

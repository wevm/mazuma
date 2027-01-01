import * as childProcess from 'node:child_process'
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import { afterAll, beforeAll, expect, test } from 'vite-plus/test'
import * as Charts from '../../charts.js'
import * as Command from '../../command.js'
import * as Images from '../../images.js'
import * as Pictures from '../../pictures.js'
import * as Png from '../../png.js'

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'sanguine-pictures-'))
let studio: Pictures.Studio
beforeAll(async () => {
  studio = await Pictures.open()
})
afterAll(async () => {
  await studio.close()
  fs.rmSync(folder, { recursive: true })
})

/** Draws a chart into a file, and returns its bytes. */
function draw(args: readonly string[], name: string): Buffer {
  const file = path.join(folder, name)
  childProcess.execFileSync(Command.binary, ['draw', ...args, '--out', file], {
    cwd: Charts.folder,
    stdio: 'pipe',
  })
  return fs.readFileSync(file)
}

/**
 * Removes the rows that a screenshot adds at the end of a chart with a part of
 * a pixel.
 */
const cut = (image: Png.Image, height: number): Png.Image => ({
  ...image,
  data: image.data.subarray(0, image.width * height * 4),
  height,
})

// Each pixel needs its color within one pixel in the other picture, and a
// channel can move by an eighth. Chromium draws a curve with fewer straight
// lines, and its letters are a little lighter.
const paint = { channelLimit: 32, reach: 1 }

// These charts hold every kind of shape and paint. The own theme has round
// corners.
const few = Charts.pick([
  'monthly',
  'gradients',
  'patterns',
  'paint',
  'own-theme',
  'own-donut',
  'pie',
  'treemap',
  'flow',
  'radar',
  'symbols',
  'rotate-wrap',
  'heatmap',
  'zoom-line',
])
const cases = [
  ...Charts.cases.map((item) => ({
    item,
    look: 'light',
    name: item.name,
    scale: 2,
  })),
  ...few.map((item) => ({ item, look: 'light', name: item.name, scale: 1 })),
  ...few.map((item) => ({ item, look: 'dark', name: item.name, scale: 2 })),
]

test.each(cases)(
  'a PNG of $name at scale $scale in $look looks as in Chromium',
  async ({ item, look, scale }) => {
    const args = [...item.args, '--appearance', look]
    const own = Png.read(
      draw([...args, '--scale', String(scale)], `${item.name}.png`),
    )
    const page = await studio.draw(Command.draw(args), scale)
    expect(page.width).toBe(own.width)
    // A chart can end inside a pixel of the page.
    expect(Math.abs(page.height - own.height)).toBeLessThanOrEqual(scale)
    const other = cut(page, Math.min(own.height, page.height))
    const same = cut(own, other.height)
    expect(Images.compare(same, other)).toBeLessThan(
      scale === 1 ? 0.01 : 0.0025,
    )
    expect(Images.comparePaint(same, other, paint)).toBeLessThan(0.002)
  },
)

test.each(few)('a WebP of $name has the pixels of the PNG', async (item) => {
  const png = await studio.decode(
    draw(item.args, `${item.name}.png`),
    'image/png',
  )
  const webp = await studio.decode(
    draw(item.args, `${item.name}.webp`),
    'image/webp',
  )
  expect([webp.width, webp.height]).toEqual([png.width, png.height])
  expect(Buffer.from(webp.data).equals(Buffer.from(png.data))).toBe(true)
})

// A budget is the size of today with a small margin. The same charts from resvg
// have 992,395 bytes after "oxipng -o max", and 657,570 bytes after "cwebp
// -lossless -z 9".
test.each([
  ['png', 770_000],
  ['webp', 584_000],
] as const)(
  'all shared charts together need %s files of %i bytes or fewer',
  (format, budget) => {
    const sizes = Charts.cases.map(
      (item) => draw(item.args, `${item.name}.${format}`).length,
    )
    expect(sizes.reduce((sum, size) => sum + size, 0)).toBeLessThanOrEqual(
      budget,
    )
  },
)

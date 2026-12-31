import * as childProcess from 'node:child_process'
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import { bar, ChartError } from '@wevm/sanguine'
import { image, load } from '@wevm/sanguine/image'
import { afterAll, expect, test } from 'vitest'
import * as Bundle from '../../../test/bundle.js'
import * as Charts from '../../../test/charts.js'
import * as Command from '../../../test/command.js'
import * as Package from '../../../test/package.js'
import * as Png from '../../../test/png.js'

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'sanguine-image-'))
afterAll(() => fs.rmSync(folder, { recursive: true }))

/** Draws a shared chart with the command line. */
function draw(item: Charts.Case, format: 'png' | 'webp', args: readonly string[] = []): Buffer {
  const file = path.join(folder, `${item.name}.${format}`)
  childProcess.execFileSync(Command.binary, ['draw', ...item.args, ...args, '--out', file], {
    cwd: Charts.folder,
    stdio: 'pipe',
  })
  return fs.readFileSync(file)
}

// A bar chart, a chart with patterns, one with gradients, a pie, a flow, and a map of cells.
const items = Charts.pick(['monthly', 'patterns', 'gradients', 'pie', 'flow', 'heatmap'])

test.each(items)('the library draws the PNG and the WebP of the command line: $name', (item) => {
  const chart = Charts.read(item)
  for (const format of ['png', 'webp'] as const)
    expect(draw(item, format).equals(image(chart, { format })), format).toBe(true)
})

const months = [
  { month: 'Jan', sales: 4 },
  { month: 'Feb', sales: 9 },
]
const small = { data: months, marks: [bar({ x: 'month', y: 'sales' })], width: 300 }

test('the options set the colors and the number of pixels', () => {
  const [item] = items as [Charts.Case]
  const options = { appearance: 'dark', format: 'png', scale: 1.5 } as const
  const args = ['--appearance', 'dark', '--scale', '1.5']
  expect(draw(item, 'png', args).equals(image(Charts.read(item), options))).toBe(true)
  const [once, twice] = [1, undefined].map((scale) => Png.read(Buffer.from(image(small, { scale }))))
  expect(once?.width).toBe(300)
  expect(twice?.width).toBe(600)
})

test('a compiled core draws the same bytes', async () => {
  const file = path.join(Package.library, 'dist/internal/image.wasm')
  const module = new WebAssembly.Module(fs.readFileSync(file))
  expect(image(small, { module })).toEqual(image(small))
  await load({ module })
  expect(image(small)).toEqual(image(small, { module }))
})

test('a mistake names its place', () => {
  const mark = bar({ x: 'month', y: 'sales' })
  for (const [chart, options, message] of [
    [{ ...small, marks: [bar({ x: 'month', y: 'profit' })] }, {}, 'no column'],
    [small, { scale: 5 }, 'the scale of a picture is 0.5 to 4'],
    [small, { scale: Number.NaN }, 'the scale of a picture is 0.5 to 4'],
    [{ ...small, height: 4000, width: 4000 }, { scale: 4 }, 'pixels'],
    [{ ...small, marks: [{ ...mark, shape: () => '<g/>' }] }, {}, 'shape holds code'],
    [{ ...small, marks: [{ ...mark, style: () => ({}) }] }, {}, 'style holds code'],
  ] as const) {
    expect(() => image(chart, options), message).toThrow(ChartError)
    expect(() => image(chart, options), message).toThrow(message)
  }
})

test('a page without pictures downloads nothing for them', async () => {
  const code = "import { mount } from '@wevm/sanguine'\nmount(document.body, { data: [], marks: [] })"
  const page = await Bundle.bundle({ code, name: 'without-pictures' })
  expect(page.code).not.toContain('image')
  const other = "import { image } from '@wevm/sanguine/image'\nconsole.log(image({ marks: [] }))"
  expect((await Bundle.bundle({ code: other, name: 'pictures' })).code).toContain('image')
})

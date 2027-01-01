import * as fs from 'node:fs'
import * as path from 'node:path'
import { Bar, ChartFile, Mark } from '@wevm/sanguine'
import type { Scene } from '@wevm/sanguine'
import { Picture } from '@wevm/sanguine/image'
import { expect, test } from 'vite-plus/test'
import * as Bytes from '../../test/bytes.js'
import * as Charts from '../../test/charts.js'
import * as Command from '../../test/command.js'
import * as Images from '../../test/images.js'
import { library } from '../../test/package.js'
import * as Png from '../../test/png.js'

const data = [
  { month: 'Jan', sales: 4 },
  { month: 'Feb', sales: 7 },
]
const marks = [Bar.create({ x: 'month', y: 'sales' })]
const [lines] = Charts.pick(['lines'])

test('the text of a chart file becomes the picture of the command line', () => {
  const text = JSON.stringify(Charts.read(lines!))
  for (const format of ['png', 'webp'] as const) {
    const own = Picture.toBytes(text, { appearance: 'dark', format, scale: 1 })
    const other = Command.picture(lines!, format, [
      '--appearance',
      'dark',
      '--scale',
      '1',
    ])
    expect(Buffer.from(own).equals(other)).toBe(true)
  }
})

// These charts hold every kind of shape and paint of this version.
const names = [
  'bars-text',
  'gradients',
  'heatmap',
  'labels',
  'lines',
  'log',
  'monthly',
  'own-area',
  'own-theme',
  'patterns',
  'percent-area',
  'symbols',
  'turned',
  'zoom-scatter',
]
test.for(Charts.pick(names))(
  'the shapes of $name make the picture of the core',
  (item) => {
    const chart = Charts.read(item)
    for (const appearance of ['light', 'dark'] as const) {
      const [own, other] = [ChartFile.parse(chart), JSON.stringify(chart)]
        .map((own) => Picture.toBytes(own, { appearance }))
        .map((bytes) => Png.read(Buffer.from(bytes))) as [Png.Image, Png.Image]
      expect([own.width, own.height]).toEqual([other.width, other.height])
      // The shapes have two decimals, so the edge of a curve can have another
      // shade.
      expect(Images.compare(own, other)).toBeLessThan(0.0001)
    }
  },
)

test('a chart with functions becomes a picture', () => {
  const chart = { data, height: 100, marks, width: 200 }
  const plain = Picture.toBytes(chart)
  const axes = { y: { format: (value: number) => `${value} km` } }
  const own = Picture.toBytes({ ...chart, axes })
  const [a, b] = [plain, own].map((bytes) => Png.read(Buffer.from(bytes)))
  expect([b!.width, b!.height]).toEqual([400, 200])
  expect(Images.compare(a!, b!)).toBeGreaterThan(0.001)
})

test('an empty group of an app leaves its place in the picture empty', () => {
  const chart = { data, height: 100, width: 200 }
  const [group, none] = [['g', {}] as Scene.Shape, []].map((shape) =>
    Picture.toBytes({ ...chart, marks: [Mark.shaped(marks[0]!, () => shape)] }),
  )
  expect(group).toEqual(none)
})

test('the own shapes of an app are a part of the picture', () => {
  const chart = { data, height: 100, width: 200 }
  const box = ({
    height,
    width,
    x,
    y,
  }: Record<'height' | 'width' | 'x' | 'y', number>): Scene.Shape => [
    'rect',
    { fill: ['#0088ff', '#0091ff'], height, width, x, y },
  ]
  const [plain, own] = [
    marks,
    [Mark.shaped(marks[0]!, (drawn) => [box(drawn)])],
  ].map((marks) => Png.read(Buffer.from(Picture.toBytes({ ...chart, marks }))))
  expect(Images.compare(plain!, own!)).toBeLessThan(0.0001)
})

test('a chart without a picture names its mistake', () => {
  expect(() => Picture.toBytes({ data, marks }, { scale: 9 })).toThrow(
    'the scale of a picture is 0.5 to 4',
  )
  const logo: Mark.Mark = (scene) => () => {
    scene.shapes.push(['image', { href: 'https://example.com/logo.png' }])
  }
  expect(() => Picture.toBytes({ data, marks: [...marks, logo] })).toThrow(
    "a picture has no 'image'",
  )
  expect(() => Picture.toBytes('{"data":')).toThrow(
    'invalid JSON at line 1, column 9',
  )
})

test('no other part of the library brings the code for pictures', () => {
  for (const entry of ['', '/server']) {
    const code = `import * as Own from '@wevm/sanguine${entry}'\nglobalThis.own = { ...Own }`
    expect(Bytes.measure(code).modules).not.toContain('internal/library')
  }
})

test('a compiled library draws the same bytes', async () => {
  const module = new WebAssembly.Module(
    fs.readFileSync(path.join(library, 'dist/image.wasm')),
  )
  const chart = { data, marks, width: 300 }
  expect(Picture.toBytes(chart, { module })).toEqual(Picture.toBytes(chart))
  await Picture.load(module)
  expect(Picture.toBytes(chart)).toEqual(Picture.toBytes(chart, { module }))
})

test('a picture has a limit for its pixels, and its scale is a number', () => {
  expect(() => Picture.toBytes({ data, marks }, { scale: NaN })).toThrow(
    '0.5 to 4',
  )
  expect(() =>
    Picture.toBytes({ data, height: 4000, marks, width: 4000 }, { scale: 4 }),
  ).toThrow('pixels')
})

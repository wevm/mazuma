import { image as core } from '@wevm/sanguine/image'
import { expect, test } from 'vitest'
import * as Bytes from '../../test/bytes.js'
import * as Charts from '../../test/charts.js'
import * as Images from '../../test/images.js'
import * as Png from '../../test/png.js'
import { bar, fromJson, type Mark, type Shape, shaped } from '../../test/typescript.js'
import { image } from '../../test/typescript_image.js'

const data = [{ month: 'Jan', sales: 4 }, { month: 'Feb', sales: 7 }]
const marks = [bar({ x: 'month', y: 'sales' })]
const [lines] = Charts.pick(['lines'])

test('the text of a chart file becomes the picture of the core', () => {
  const chart = Charts.read(lines!)
  for (const format of ['png', 'webp'] as const) {
    const options = { appearance: 'dark', format, scale: 1 } as const
    expect(image(JSON.stringify(chart), options)).toEqual(core(chart, options))
  }
})

// These charts hold every kind of shape and paint of this version.
const names = [
  'bars-text', 'gradients', 'heatmap', 'labels', 'lines', 'log', 'monthly', 'own-area', 'own-theme',
  'patterns', 'percent-area', 'symbols', 'turned', 'zoom-scatter',
]
test.for(Charts.pick(names))('the shapes of $name make the picture of the core', (item) => {
  const chart = Charts.read(item)
  for (const appearance of ['light', 'dark'] as const) {
    const [own, other] = [image(fromJson(chart), { appearance }), core(chart, { appearance })]
      .map((bytes) => Png.read(Buffer.from(bytes))) as [Png.Image, Png.Image]
    expect([own.width, own.height]).toEqual([other.width, other.height])
    // The shapes have two decimals, so the edge of a curve can have another shade.
    expect(Images.compare(own, other)).toBeLessThan(0.0001)
  }
})

test('a chart with functions becomes a picture', () => {
  const chart = { data, height: 100, marks, width: 200 }
  const plain = image(chart)
  const axes = { y: { format: (value: number) => `${value} km` } }
  const own = image({ ...chart, axes })
  const [a, b] = [plain, own].map((bytes) => Png.read(Buffer.from(bytes)))
  expect([b!.width, b!.height]).toEqual([400, 200])
  expect(Images.compare(a!, b!)).toBeGreaterThan(0.001)
})

test('the own shapes of an app are a part of the picture', () => {
  const chart = { data, height: 100, width: 200 }
  const box = ({ height, width, x, y }: Record<'height' | 'width' | 'x' | 'y', number>): Shape =>
    ['rect', { fill: ['#0088ff', '#0091ff'], height, width, x, y }]
  const [plain, own] = [marks, [shaped(marks[0]!, (drawn) => [box(drawn)])]].map((marks) =>
    Png.read(Buffer.from(image({ ...chart, marks }))),
  )
  expect(Images.compare(plain!, own!)).toBeLessThan(0.0001)
})

test('a chart without a picture names its mistake', () => {
  expect(() => image({ data, marks }, { scale: 9 })).toThrow('the scale of a picture is 0.5 to 4')
  const logo: Mark = (scene) => () => {
    scene.shapes.push(['image', { href: 'https://example.com/logo.png' }])
  }
  expect(() => image({ data, marks: [...marks, logo] })).toThrow("a picture has no 'image'")
  expect(() => image('{"data":')).toThrow('invalid JSON at line 1, column 9')
})

test('no other part of the library brings the code for pictures', () => {
  for (const entry of ['', '/json', '/server']) {
    const code = `import * as Own from '#sanguine${entry}'\nglobalThis.own = { ...Own }`
    expect(Bytes.measure(code).modules).not.toContain('internal/library')
  }
})

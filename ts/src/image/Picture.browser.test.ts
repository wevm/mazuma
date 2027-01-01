import { Picture } from '@wevm/sanguine/image'
import { expect, test } from 'vite-plus/test'
import { commands } from 'vite-plus/test/browser'

const data = [
  { month: 'Jan', sales: 4 },
  { month: 'Feb', sales: 9 },
  { month: 'Mar', sales: 6 },
]
const charts = [
  { data, marks: [{ type: 'bar', x: 'month', y: 'sales' }], title: 'Sales' },
  { data, marks: [{ label: '{month}', type: 'arc', value: 'sales' }] },
]

const wasm = () =>
  performance
    .getEntriesByType('resource')
    .map((entry) => new URL(entry.name).pathname.split('/').at(-1))
    .filter((name) => name?.endsWith('.wasm'))

test('a browser draws the bytes of a server, and loads one library for them', async () => {
  expect(() => Picture.toBytes(JSON.stringify(charts[0]))).toThrow(
    'Wait for `Picture.load()`',
  )
  await Picture.load()
  for (const chart of charts)
    for (const format of ['png', 'webp'] as const) {
      const bytes = Picture.toBytes(JSON.stringify(chart), { format })
      expect([...bytes]).toEqual(await commands.renderImage(chart, format))
      const picture = await createImageBitmap(
        new Blob([bytes], { type: `image/${format}` }),
      )
      expect(picture.width).toBe(1280)
    }
  expect(wasm()).toEqual(['image.wasm'])
})

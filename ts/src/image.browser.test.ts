import { arc, bar } from '@wevm/sanguine'
import { image, load } from '@wevm/sanguine/image'
import { expect, test } from 'vitest'
import { commands } from 'vitest/browser'

const data = [
  { month: 'Jan', sales: 4 },
  { month: 'Feb', sales: 9 },
  { month: 'Mar', sales: 6 },
]
const charts = {
  bars: { data, marks: [bar({ x: 'month', y: 'sales' })], title: 'Sales' },
  pie: { data, marks: [arc({ label: '{month}', value: 'sales' })] },
}

const wasm = () =>
  performance
    .getEntriesByType('resource')
    .map((entry) => new URL(entry.name).pathname.split('/').at(-1))
    .filter((name) => name?.endsWith('.wasm'))

test('a browser draws the bytes of a server, and loads one core for them', async () => {
  expect(() => image(charts.bars)).toThrow("load() from '@wevm/sanguine/image'")
  await load()
  for (const chart of Object.values(charts))
    for (const format of ['png', 'webp'] as const) {
      const bytes = image(chart, { format })
      expect([...bytes]).toEqual(await commands.renderImage(chart, format))
      const picture = await createImageBitmap(new Blob([bytes], { type: `image/${format}` }))
      expect(picture.width).toBe(1280)
    }
  expect(wasm()).toEqual(['image.wasm'])
})

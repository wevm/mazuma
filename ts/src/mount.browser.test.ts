import { bar, mount, render } from '@wevm/sanguine'
import { fromJson } from '@wevm/sanguine/json'
import { expect, test } from 'vite-plus/test'
import { commands } from 'vite-plus/test/browser'
import * as Picture from '../test/browser/picture.js'
import * as Reader from '../test/browser/reader.js'
import * as Random from '../test/fuzz/random.js'
import { parts } from '../test/parity/parts.js'

const data = [
  { month: 'Jan', sales: 4 },
  { month: 'Feb', sales: 9 },
  { month: 'Mar', sales: 6 },
]
const marks = [bar({ x: 'month', y: 'sales' })]
const picture = () => Reader.find('main>div>svg')

const cases = Object.entries(parts).flatMap(([name, { make }]) =>
  (['light', 'dark'] as const).map((scheme) => ({ make, name, scheme })),
)
test.for(cases)(
  'elements show the $name of the text on a $scheme page',
  async (item) => {
    await commands.setMedia({ colorScheme: item.scheme })
    const [left, right] = [Reader.addElement(), Reader.addElement()]
    for (let run = 0; run < 20; run++) {
      const chart = fromJson(item.make(Random.create(run)))
      // The marks of a chart file enter, and this test compares the picture at rest.
      const view = mount(left, { ...chart, parts: [] })
      right.innerHTML = render({ ...chart, width: left.clientWidth })
      const shown = Picture.read(left.querySelector('svg:last-child')!)
      const text = Picture.read(right.querySelector('svg')!)
      expect(shown.length).toBeGreaterThan(0)
      expect(shown, `run ${run}`).toEqual(text)
      view.destroy()
    }
  },
)

test('a chart follows the width of its element, and stops after its end', async () => {
  const element = Reader.addElement()
  element.style.width = '300px'
  const chart = mount(element, { data, marks })
  expect(picture().getAttribute('width')).toBe('300')
  element.style.width = '500px'
  await expect.poll(() => picture().getAttribute('width')).toBe('500')
  // Any change asks for a frame, and this one comes after the end.
  chart.update({ data, height: 400, marks })
  chart.destroy()
  element.style.width = '200px'
  await Reader.wait(100)
  expect(picture().getAttribute('width')).toBe('500')
})

test('new data draws at once', () => {
  const chart = mount(Reader.addElement(), { data, marks, title: 'Sales' })
  Reader.onClose(chart.destroy)
  const title = () => Reader.find('main title').textContent
  expect(title()).toBe(
    'Sales, bar chart with 1 series, Jan to Mar, values from 4 to 9',
  )
  chart.update({ data: data.slice(0, 2), marks, title: 'Sales' })
  expect(title()).toBe(
    'Sales, bar chart with 1 series, Jan to Feb, values from 4 to 9',
  )
})

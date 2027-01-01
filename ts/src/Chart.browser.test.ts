import * as Sanguine from '@wevm/sanguine'
import {
  Axes,
  Bar,
  Chart,
  ChartFile,
  Control,
  Drill,
  Events,
  Explore,
  Keys,
  Label,
  Linked,
  Mark,
  Motion,
  Names,
  Panel,
  RuleCursor,
  Tooltip,
  Treemap,
} from '@wevm/sanguine'
import { expect, test } from 'vite-plus/test'
import { commands } from 'vite-plus/test/browser'
import * as Picture from '../test/browser/picture.js'
import * as Pointer from '../test/browser/pointer.js'
import * as Range from '../test/browser/range.js'
import * as Reader from '../test/browser/reader.js'
import * as Random from '../test/fuzz/random.js'
import { parts } from '../test/parity/parts.js'

const make = (sales: number): Chart.Chart => ({
  data: [
    { month: 'Jan', sales },
    { month: 'Feb', sales: 2 },
  ],
  marks: [Bar.create({ x: 'month', y: 'sales' })],
  parts: [Tooltip.create(), Keys.create()],
})

/** Adds an element as wide as the picture of a server. */
function addElement(html: string, width = 640): HTMLElement {
  const element = Reader.addElement()
  element.style.width = `${width}px`
  element.innerHTML = html
  return element
}

test('no module of the index takes the name of a global', () => {
  const names = Object.keys(Sanguine)
  expect(names).toContain('Chart')
  expect(names.filter((name) => name in globalThis)).toEqual([])
})

test('a chart from a server responds without a new drawing', async () => {
  const element = addElement(Chart.toHtml(make(4)))
  const picture = element.querySelector('svg')
  const chart = Chart.hydrate(element, make(4))
  Reader.onClose(chart.destroy)
  expect(element.querySelector('svg')).toBe(picture)

  await commands.point('main', 0.7, 0.6)
  await expect.poll(() => element.textContent).toContain('Feb\nsales  2')
  const bars = [...picture!.querySelectorAll('path')].map(
    (path) => path.style.opacity,
  )
  expect(bars).toEqual(['0.32', '1'])

  chart.update({ ...make(4), parts: [] })
  expect(element.querySelector('svg'), 'the same picture stays').toBe(picture)
  chart.update(make(9))
  expect(element.querySelector('svg')).not.toBe(picture)
  expect(element.querySelectorAll('svg')).toHaveLength(1)
})

test('the picture of a server has the elements and the colors of a browser', () => {
  const chart = {
    data: make(4).data,
    marks: [
      Mark.styled(Bar.create({ x: 'month', y: 'sales' }), () => ({
        opacity: 0.5,
      })),
    ],
  }
  const server = addElement(Chart.toHtml(chart)).querySelector('svg')!
  const element = addElement('')
  Reader.onClose(Chart.mount(element, chart).destroy)
  const browser = element.querySelector('svg')!
  const describe = (svg: Element) =>
    [...svg.querySelectorAll('*')].map((shape) => [
      shape.tagName,
      shape.textContent,
      shape.getAttributeNames(),
      getComputedStyle(shape).fill,
      getComputedStyle(shape).stroke,
    ])
  expect(describe(server)).toEqual(describe(browser))
  const boxes = [server, browser].map((svg) => svg.getBoundingClientRect())
  expect(boxes[0]!.height).toBeCloseTo(boxes[1]!.height, 1)
})

test('a chart at another width, and an element without one, draw at once', () => {
  for (const html of [Chart.toHtml(make(4)), '']) {
    const element = addElement(html, 400)
    Reader.onClose(Chart.hydrate(element, make(4)).destroy)
    expect(element.querySelectorAll('svg')).toHaveLength(1)
    expect(element.querySelector('svg')!.getAttribute('width')).toBe('400')
  }
})

test('a part learns that the picture is on the page already', () => {
  const states: unknown[] = []
  const part = (stage: Chart.Stage) => void states.push(stage.isDrawn)
  for (const html of [Chart.toHtml(make(4)), ''])
    Reader.onClose(
      Chart.hydrate(addElement(html), { ...make(4), parts: [part] }).destroy,
    )
  expect(states).toEqual([true, false])
})

test('an end leaves the picture alone', async () => {
  const element = addElement(Chart.toHtml(make(4)))
  Chart.hydrate(element, make(4)).destroy()
  expect(element.querySelectorAll('input, div>div')).toHaveLength(0)
  await commands.point('main', 0.7, 0.6)
  await Reader.wait(50)
  expect(element.textContent).not.toContain('sales  2')
})

test('a tree from a server opens a branch with a click', async () => {
  const toChart = (open = Drill.create()): Chart.Chart => ({
    data: [],
    marks: [
      Treemap.create({
        data: {
          children: [
            { children: [{ name: 'dom', value: 60 }], name: 'react' },
            { name: 'app', value: 40 },
          ],
          name: 'bundle',
        },
        drill: open,
        label: Label.treemap(),
      }),
    ],
    parts: [Tooltip.create(), open],
  })
  const element = addElement(Chart.toHtml(toChart()))
  Reader.onClose(Chart.hydrate(element, toChart()).destroy)
  const texts = () =>
    [...element.querySelectorAll('svg text')].map((text) => text.textContent)
  const first = texts()
  expect(first).not.toContain('›')
  await commands.clickAt('main>div', 0.1, 0.6)
  await expect.poll(texts).toContain('›')
})

test('a chart from a server zooms with its first gesture', async () => {
  const seen: Chart.Visible[] = []
  const chart: Chart.Chart = {
    axes: Axes.zoom({}),
    data: Range.weeks,
    marks: [Bar.create({ x: 'week', y: 'orders' })],
    parts: [
      Tooltip.create(),
      Explore.create([Control.wheel], {
        onZoom: (visible) => seen.push(visible),
      }),
      Keys.create(),
    ],
  }
  const element = addElement(Chart.toHtml(chart))
  const picture = element.querySelector('svg')
  Reader.onClose(Chart.hydrate(element, chart).destroy)
  expect(element.querySelector('svg')).toBe(picture)
  Pointer.wheel('main>div', [300, 150], { ctrlKey: true, deltaY: -90 })
  await expect.poll(() => seen.at(-1)?.isMoving).toBe(false)
  const [from, to] = seen.at(-1)!.x!
  expect(from).toBeGreaterThan(0)
  expect(to).toBeLessThan(29)
  expect(element.querySelector('svg')).not.toBe(picture)
})

const data = [
  { month: 'Jan', sales: 4 },
  { month: 'Feb', sales: 9 },
  { month: 'Mar', sales: 6 },
]
const marks = [Bar.create({ x: 'month', y: 'sales' })]
// A chart that ended leaves its picture without an element around it.
const picture = () => Reader.find('main>svg, main>div>svg:last-child')

const cases = Object.entries(parts).flatMap(([name, { make }]) =>
  (['light', 'dark'] as const).map((scheme) => ({ make, name, scheme })),
)
test.for(cases)(
  'elements show the $name of the text on a $scheme page',
  async (item) => {
    await commands.setMedia({ colorScheme: item.scheme })
    const [left, right] = [Reader.addElement(), Reader.addElement()]
    for (let run = 0; run < 20; run++) {
      const chart = ChartFile.parse(item.make(Random.create(run)))
      // The marks of a chart file enter, and this test compares the picture at
      // rest.
      const view = Chart.mount(left, { ...chart, parts: [] })
      right.innerHTML = Chart.toSvg({ ...chart, width: left.clientWidth })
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
  const chart = Chart.mount(element, { data, marks })
  expect(picture().getAttribute('width')).toBe('300')
  element.style.width = '500px'
  await expect.poll(() => picture().getAttribute('width')).toBe('500')
  element.style.display = 'none'
  await Reader.wait(100)
  expect(picture().getAttribute('width'), 'a hidden chart stays').toBe('500')
  element.style.display = ''
  // Any change asks for a frame, and this one comes after the end.
  chart.update({ data, height: 400, marks })
  chart.destroy()
  element.style.width = '200px'
  await Reader.wait(100)
  expect(picture().getAttribute('width')).toBe('500')
})

test('a chart without marks is an empty card until its marks arrive', async () => {
  const element = Reader.addElement()
  const chart = Chart.mount(element, {
    data: [],
    marks: [],
    parts: [
      Panel.create(),
      RuleCursor.create(),
      Names.create(),
      Linked.create('empty'),
      Events.create(),
      Keys.create(),
      Motion.create(),
    ],
  })
  Reader.onClose(chart.destroy)
  await commands.point('main>div', 0.5, 0.5)
  Reader.find<HTMLElement>('input').focus()
  Reader.press('ArrowRight')
  expect(picture().querySelectorAll('rect')).toHaveLength(1)
  expect(Reader.find('main title').textContent).toBe('Chart without data')
  chart.update({ data, marks })
  await expect.poll(() => picture().querySelectorAll('path').length).toBe(3)
  chart.update({ data: [], marks: [] })
  await expect.poll(() => picture().querySelectorAll('path').length).toBe(0)
})

test('a chart starts again in the element of one that ended', () => {
  const element = Reader.addElement()
  for (const start of [Chart.mount, Chart.hydrate, Chart.mount] as const) {
    start(element, { data, marks }).destroy()
    expect(element.querySelectorAll('svg')).toHaveLength(1)
    expect(picture().querySelectorAll('path')).toHaveLength(3)
  }
  const chart = Chart.hydrate(element, { data, marks })
  Reader.onClose(chart.destroy)
  chart.update({ data: data.slice(0, 2), marks })
  expect(element.querySelectorAll('svg')).toHaveLength(1)
  expect(picture().querySelectorAll('path')).toHaveLength(2)
})

test('new data draws at once', () => {
  const chart = Chart.mount(Reader.addElement(), {
    data,
    marks,
    title: 'Sales',
  })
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

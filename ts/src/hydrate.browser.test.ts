import {
  bar,
  type Chart,
  drill,
  explore,
  hydrate,
  keys,
  mount,
  renderHtml,
  type Stage,
  styled,
  tooltip,
  treemap,
  treemapLabel,
  type Visible,
  wheel,
  zoom,
} from '@wevm/sanguine'
import { expect, test } from 'vite-plus/test'
import { commands } from 'vite-plus/test/browser'
import * as Pointer from '../test/browser/pointer.js'
import * as Range from '../test/browser/range.js'
import * as Reader from '../test/browser/reader.js'

const make = (sales: number): Chart => ({
  data: [
    { month: 'Jan', sales },
    { month: 'Feb', sales: 2 },
  ],
  marks: [bar({ x: 'month', y: 'sales' })],
  parts: [tooltip(), keys()],
})

/** Adds an element as wide as the picture of a server. */
function addElement(html: string, width = 640): HTMLElement {
  const element = Reader.addElement()
  element.style.width = `${width}px`
  element.innerHTML = html
  return element
}

test('a chart from a server responds without a new drawing', async () => {
  const element = addElement(renderHtml(make(4)))
  const picture = element.querySelector('svg')
  const chart = hydrate(element, make(4))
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
    marks: [styled(bar({ x: 'month', y: 'sales' }), () => ({ opacity: 0.5 }))],
  }
  const server = addElement(renderHtml(chart)).querySelector('svg')!
  const element = addElement('')
  Reader.onClose(mount(element, chart).destroy)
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
  for (const html of [renderHtml(make(4)), '']) {
    const element = addElement(html, 400)
    Reader.onClose(hydrate(element, make(4)).destroy)
    expect(element.querySelectorAll('svg')).toHaveLength(1)
    expect(element.querySelector('svg')!.getAttribute('width')).toBe('400')
  }
})

test('a part learns that the picture is on the page already', () => {
  const states: unknown[] = []
  const part = (stage: Stage) => void states.push(stage.isDrawn)
  for (const html of [renderHtml(make(4)), ''])
    Reader.onClose(
      hydrate(addElement(html), { ...make(4), parts: [part] }).destroy,
    )
  expect(states).toEqual([true, false])
})

test('an end leaves the picture alone', async () => {
  const element = addElement(renderHtml(make(4)))
  hydrate(element, make(4)).destroy()
  expect(element.querySelectorAll('input, div>div')).toHaveLength(0)
  await commands.point('main', 0.7, 0.6)
  await Reader.wait(50)
  expect(element.textContent).not.toContain('sales  2')
})

test('a tree from a server opens a branch with a click', async () => {
  const toChart = (open = drill()): Chart => ({
    data: [],
    marks: [
      treemap({
        data: {
          children: [
            { children: [{ name: 'dom', value: 60 }], name: 'react' },
            { name: 'app', value: 40 },
          ],
          name: 'bundle',
        },
        drill: open,
        label: treemapLabel(),
      }),
    ],
    parts: [tooltip(), open],
  })
  const element = addElement(renderHtml(toChart()))
  Reader.onClose(hydrate(element, toChart()).destroy)
  const texts = () =>
    [...element.querySelectorAll('svg text')].map((text) => text.textContent)
  const first = texts()
  expect(first).not.toContain('›')
  await commands.clickAt('main>div', 0.1, 0.6)
  await expect.poll(texts).toContain('›')
})

test('a chart from a server zooms with its first gesture', async () => {
  const seen: Visible[] = []
  const chart: Chart = {
    axes: zoom({}),
    data: Range.weeks,
    marks: [bar({ x: 'week', y: 'orders' })],
    parts: [
      tooltip(),
      explore([wheel], { onZoom: (visible) => seen.push(visible) }),
      keys(),
    ],
  }
  const element = addElement(renderHtml(chart))
  const picture = element.querySelector('svg')
  Reader.onClose(hydrate(element, chart).destroy)
  expect(element.querySelector('svg')).toBe(picture)
  Pointer.wheel('main>div', [300, 150], { ctrlKey: true, deltaY: -90 })
  await expect.poll(() => seen.at(-1)?.isMoving).toBe(false)
  const [from, to] = seen.at(-1)!.x!
  expect(from).toBeGreaterThan(0)
  expect(to).toBeLessThan(29)
  expect(element.querySelector('svg')).not.toBe(picture)
})

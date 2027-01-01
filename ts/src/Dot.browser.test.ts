import {
  Axes,
  Bar,
  Chart,
  ChartFile,
  Dot,
  Keys,
  RuleCursor,
  Scale,
  Tooltip,
} from '@wevm/sanguine'
import { expect, test } from 'vite-plus/test'
import { commands, userEvent } from 'vite-plus/test/browser'
import * as Reader from '../test/browser/reader.js'

const parts = [Tooltip.create(), Keys.create()]

function show(chart: Chart.Chart) {
  Reader.onClose(Chart.mount(Reader.addElement(), { parts, ...chart }).destroy)
}

const panel = () => Reader.find<HTMLElement>('main>div>div')
const words = () => (panel().style.opacity === '1' ? panel().textContent : '')

/** Points at a share of the box of a shape. */
async function pointAt(
  shape: Element,
  left: number,
  top: number,
): Promise<void> {
  const [card, box] = [Reader.find('main>div'), shape].map((own) =>
    own.getBoundingClientRect(),
  ) as [DOMRect, DOMRect]
  const x = (box.left + box.width * left - card.left) / card.width
  const y = (box.top + box.height * top - card.top) / card.height
  await commands.point('main>div', x, y)
}

const scatter = {
  axes: Axes.create({
    x: { domain: [0, 20], scale: Scale.linear },
    y: { domain: [0, 100] },
  }),
  data: [
    { price: 50, votes: 400, weight: 10 },
    { price: 50, votes: 100, weight: 10.5 },
    { price: 20, votes: 100, weight: 14 },
  ],
}
const dots = () => [...document.querySelectorAll('main circle')]

test('the dot on top answers where two dots overlap', async () => {
  const marks = [
    Dot.create({
      size: Scale.size('votes', [60, 120]),
      x: 'weight',
      y: 'price',
    }),
  ]
  show({ ...scatter, marks })
  const [large, small] = dots()
  // The middle of the large dot lies below the small one.
  await pointAt(large!, 0.5, 0.5)
  await expect.poll(words).toBe('10.5\nprice  50')
  await pointAt(large!, 0.05, 0.5)
  await expect.poll(words).toBe('10\nprice  50')
  await pointAt(small!, 0.9, 0.5)
  await expect.poll(words).toBe('10.5\nprice  50')
})

test('the nearest dot answers in two directions, and the keys go from left to right', async () => {
  show({
    ...scatter,
    marks: [Dot.create({ size: 12, x: 'weight', y: 'price' })],
  })
  const [, second, third] = dots()
  // This place is as far to the right as the second dot, and next to the third
  // one.
  const [a, b] = [second!, third!].map((own) =>
    own.getBoundingClientRect(),
  ) as [DOMRect, DOMRect]
  await pointAt(third!, (a.right + 20 - b.left) / b.width, 0.5)
  await expect.poll(words).toBe('14\nprice  20')
  await userEvent.tab()
  await userEvent.keyboard('{Home}')
  await expect.poll(words).toBe('10\nprice  50')
  await userEvent.keyboard('{ArrowRight}')
  await expect.poll(words).toBe('10.5\nprice  50')
  expect(dots().map((own) => (own as SVGElement).style.opacity)).toEqual([
    '0.32',
    '1',
    '0.32',
  ])
})

test('a dot and a bar at one name share the tooltip, and a missing dot stays out', async () => {
  const data = [
    { goal: 5, month: 'Jan', orders: 4 },
    { goal: null, month: 'Feb', orders: 9 },
  ]
  const marks = [
    Dot.create({ x: 'month', y: 'goal' }),
    Bar.create({ x: 'month', y: 'orders' }),
  ]
  show({
    data,
    marks,
    parts: [Tooltip.create(), RuleCursor.create(), Keys.create()],
  })
  await commands.point('main>div', 0.2, 0.5)
  await expect.poll(words).toBe('Jan\norders  4\ngoal  5')
  await commands.point('main>div', 0.7, 0.5)
  await expect.poll(words).toBe('Feb\norders  9')
})

test('dots beside names on the left answer the height of the pointer', async () => {
  const data = [
    { ms: 420, route: '/search' },
    { ms: 310, route: '/login' },
  ]
  show(ChartFile.parse({ data, marks: [{ type: 'dot', x: 'ms', y: 'route' }] }))
  await commands.point('main>div', 0.9, 0.25)
  await expect.poll(words).toBe('/search420')
  await commands.point('main>div', 0.9, 0.65)
  await expect.poll(words).toBe('/login310')
})

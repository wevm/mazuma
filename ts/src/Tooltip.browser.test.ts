import { Axes, Chart, Format, Legend, Marks, Parts, Scale } from 'mazuma'
import { expect, test } from 'vite-plus/test'
import { commands, userEvent } from 'vite-plus/test/browser'
import * as Reader from '../test/browser/reader.js'

const data = [
  { day: '2026-12-01', month: 'Jan', orders: 4, refunds: 1, share: 0.1 },
  { day: '2026-12-02', month: 'Feb', orders: 9, refunds: 2, share: 0.2 },
  { day: '2026-12-03', month: 'Mar', orders: 6, refunds: 3, share: 0.3 },
]
const x = 'month'
const y = ['orders', 'refunds']
const parts = [Parts.tooltip(), Parts.keys()]

function show(chart: Omit<Chart.Chart, 'data'>) {
  const view = Chart.mount(Reader.addElement(), { data, ...chart })
  Reader.onClose(view.destroy)
  return view
}

const panel = () => Reader.find<HTMLElement>('main>div>div')
/** Returns the visible words of the tooltip, or nothing. */
const words = () => (panel().style.opacity === '1' ? panel().textContent : '')
const slider = () => Reader.find<HTMLInputElement>('main input')
const point = (left: number, top = 0.5) => commands.point('main>div', left, top)
const opacities = () =>
  [...document.querySelectorAll<SVGElement>('main path')].map(
    (bar) => bar.style.opacity,
  )

test('the nearest bar answers the pointer, and the other bars become pale', async () => {
  show({
    parts,
    axes: { y: { format: Format.number('$') } },
    marks: [Marks.bar({ x, y: 'orders' })],
  })
  await point(0.5)
  await expect.poll(words).toBe('Feb\norders  $9')
  expect(opacities()).toEqual(['0.32', '1', '0.32'])
  await point(0.02, 0.02)
  await expect.poll(words).toBe('Jan\norders  $4')
  await commands.point('body', 0, 0)
  await expect.poll(words).toBe('')
  expect(opacities()).toEqual(['1', '1', '1'])
})

test('a drawing without an active position leaves each bar alone', async () => {
  const marks = [Marks.bar({ x, y: 'orders' })]
  const view = show({ parts, marks })
  view.update({ data, marks, title: 'Orders' })
  expect(opacities()).toEqual(['', '', ''])
  await point(0.5)
  await expect.poll(words).toBe('Feb\norders  9')
  view.update({ data, marks })
  expect(opacities()).toEqual(['0.32', '1', '0.32'])
})

test('the panel stays on the card at each position', async () => {
  show({ parts, marks: [Marks.bar({ x, y })], title: 'Orders' })
  await userEvent.tab()
  for (const _ of data) {
    const [card, own] = ['main>div', 'main>div>div'].map((selector) =>
      Reader.find(selector).getBoundingClientRect(),
    ) as [DOMRect, DOMRect]
    expect(own.left).toBeGreaterThanOrEqual(card.left - 0.5)
    expect(own.right).toBeLessThanOrEqual(card.right + 0.5)
    expect(own.top).toBeGreaterThanOrEqual(card.top - 0.5)
    await userEvent.keyboard('{ArrowRight}')
  }
})

test('a touch shows a value until the next touch beside the chart', async () => {
  show({ parts, marks: [Marks.bar({ x, y: 'orders' })] })
  Reader.addElement().style.height = '100px'
  await commands.tap('main>div', 0.5, 0.5)
  await expect.poll(words).toBe('Feb\norders  9')
  await commands.tap('main>div', 0.1, 0.5)
  await expect.poll(words).toBe('Jan\norders  4')
  await commands.tap('main:last-of-type', 0.5, 0.5)
  await expect.poll(words).toBe('')
})

test('the keys move through the bars, and a screen reader has the values', async () => {
  show({ parts, marks: [Marks.bar({ x, y: 'orders' })], title: 'Orders' })
  // The browser puts a new slider in its middle.
  await userEvent.tab()
  expect(document.activeElement).toBe(slider())
  expect(slider().ariaLabel).toBe(
    'Orders, bar chart with 1 series, Jan to Mar, values from 4 to 9',
  )
  await userEvent.keyboard('{Home}')
  await expect.poll(words).toBe('Jan\norders  4')
  await userEvent.keyboard('{ArrowRight}')
  await expect.poll(words).toBe('Feb\norders  9')
  expect(slider().ariaValueText).toBe('Feb\norders  9')
  await userEvent.keyboard('{End}')
  await expect.poll(words).toBe('Mar\norders  6')
  await userEvent.keyboard('{Escape}')
  expect(words()).toBe('')
  await userEvent.keyboard('{ArrowLeft}')
  await expect.poll(words).toBe('Feb\norders  9')
  slider().blur()
  expect(words()).toBe('')
})

test('level bars answer the height of the pointer, and the arrow down goes down', async () => {
  show({
    parts,
    axes: Axes.level(),
    marks: [Marks.bar({ x: 'orders', y: 'month' })],
  })
  await point(0.5, 0.2)
  await expect.poll(words).toBe('Jan\norders  4')
  await userEvent.tab()
  await userEvent.keyboard('{Home}{ArrowDown}')
  await expect.poll(words).toBe('Feb\norders  9')
  await userEvent.keyboard('{ArrowUp}')
  await expect.poll(words).toBe('Jan\norders  4')
})

test('lines show a rule and a point for each series at the active date', async () => {
  show({
    axes: { x: { scale: Scale.time } },
    parts: [Parts.tooltip(), Parts.ruleCursor(), Parts.keys()],
    legend: Legend.create(),
    marks: [Marks.line({ x: 'day', y })],
  })
  await point(0.5)
  await expect.poll(words).toBe('Dec 2, 2026\norders  9\nrefunds  2')
  const sign = Reader.find('main svg>g')
  expect([...sign.children].map((shape) => shape.tagName)).toEqual([
    'line',
    'circle',
    'path',
  ])
  await commands.point('body', 0, 0)
  await expect.poll(() => document.querySelector('main svg>g')).toBeNull()
})

test('each value has the format of its axis, and the rule runs through the middle', async () => {
  show({
    axes: Axes.create({
      y: { format: Format.number('$') },
      y2: { format: Format.number('.0%') },
    }),
    marks: [
      Marks.bar({ x, y: 'orders' }),
      Marks.line({ axis: { y: 'y2' }, x, y: 'share' }),
    ],
    parts: [Parts.tooltip(), Parts.ruleCursor()],
  })
  await point(0.5)
  await expect.poll(words).toBe('Feb\norders  $9\nshare  20%')
  const [, bars] = document.querySelectorAll('main svg>path')
  const [sign, box] = [Reader.find('main svg>g>line'), bars!].map((element) =>
    element.getBoundingClientRect(),
  ) as [DOMRect, DOMRect]
  expect(sign.left + sign.width / 2).toBeCloseTo(box.left + box.width / 2, 0)
})

test('an update keeps the active position, and the end removes the listeners', async () => {
  const chart = show({ parts, marks: [Marks.bar({ x, y: 'orders' })] })
  await point(0.5)
  await expect.poll(words).toBe('Feb\norders  9')
  const next = data.map((row) => ({ ...row, orders: row.orders * 2 }))
  chart.update({ data: next, marks: [Marks.bar({ x, y: 'orders' })] })
  expect(words()).toBe('Feb\norders  18')
  chart.destroy()
  await commands.point('main>svg', 0.1, 0.5)
  expect(Reader.find('main').children).toHaveLength(1)
  expect(opacities()).toEqual(['', '', ''])
})

test.for(['hydrate', 'mount'] as const)(
  'after the end of %s, no pointer changes the picture',
  async (start) => {
    const marks = [Marks.bar({ x, y: 'orders' })]
    const chart = Chart[start](Reader.addElement(), { data, marks, parts })
    await commands.tap('main>div', 0.5, 0.5)
    await expect.poll(opacities).toEqual(['0.32', '1', '0.32'])
    chart.destroy()
    chart.destroy()
    const rest = opacities()
    // The next touch ends the last one, and the pointer lies on another bar.
    await commands.tap('main>:first-child', 0.1, 0.5)
    await commands.point('main>:first-child', 0.9, 0.5)
    await Reader.wait(50)
    expect(opacities()).toEqual(rest)
  },
)

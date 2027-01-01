import { Axes, Cell, Chart, Keys, Legend, Scale, Tooltip } from '@wevm/sanguine'
import { expect, test } from 'vite-plus/test'
import { commands } from 'vite-plus/test/browser'
import * as Reader from '../test/browser/reader.js'

const panel = () => Reader.find<HTMLElement>('main>div>div')
const words = () => (panel().style.opacity === '1' ? panel().textContent : '')

test('the cells of the column at the pointer show their numbers', async () => {
  const data = [
    { calls: 48, day: 'Mon', hour: '8:00' },
    { calls: 61, day: 'Mon', hour: '9:00' },
    { calls: 41, day: 'Tue', hour: '8:00' },
    { calls: null, day: 'Tue', hour: '9:00' },
  ]
  const marks = [
    Cell.create({ fill: Scale.color('calls'), x: 'hour', y: 'day' }),
  ]
  const parts = [Tooltip.create(), Keys.create()]
  const chart = {
    axes: Axes.create(),
    data,
    legend: Legend.ramp(),
    marks,
    parts,
  }
  Reader.onClose(Chart.mount(Reader.addElement(), chart).destroy)
  await commands.point('main>div', 0.3, 0.3)
  await expect.poll(words).toBe('8:00\ncalls  48\ncalls  41')
  // A cell without a number is gray, and it has nothing to tell.
  await commands.point('main>div', 0.9, 0.3)
  await expect.poll(words).toBe('9:00\ncalls  61')
})

test('a cell over two names shows its number and the first name of its middle', async () => {
  const data = [
    { calls: 7, from: 'Mon', to: 'Tue' },
    { calls: 9, from: 'Wed', to: 'Wed' },
  ]
  const marks = [
    Cell.create({ fill: Scale.color('calls'), x1: 'from', x2: 'to' }),
  ]
  const chart = { data, marks, parts: [Tooltip.create(), Keys.create()] }
  Reader.onClose(Chart.mount(Reader.addElement(), chart).destroy)
  await commands.point('main>div', 0.2, 0.5)
  await expect.poll(words).toBe('Mon\ncalls  7')
  await commands.point('main>div', 0.9, 0.5)
  await expect.poll(words).toBe('Wed\ncalls  9')
})

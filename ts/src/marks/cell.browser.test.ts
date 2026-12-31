import { expect, test } from 'vitest'
import { commands } from 'vitest/browser'
import * as Reader from '../../../test/browser/reader.js'
import {
  axes, cell, colorScale, keys, mount, ramp, tooltip,
} from '../../../test/typescript.js'

const panel = () => Reader.find<HTMLElement>('main>div>div')
const words = () => (panel().style.opacity === '1' ? panel().textContent : '')

test('the cells of the column at the pointer show their numbers', async () => {
  const data = [
    { calls: 48, day: 'Mon', hour: '8:00' }, { calls: 61, day: 'Mon', hour: '9:00' },
    { calls: 41, day: 'Tue', hour: '8:00' }, { calls: null, day: 'Tue', hour: '9:00' },
  ]
  const marks = [cell({ fill: colorScale('calls'), x: 'hour', y: 'day' })]
  const parts = [tooltip(), keys()]
  const chart = { axes: axes(), data, legend: ramp(), marks, parts }
  Reader.onClose(mount(Reader.addElement(), chart).destroy)
  await commands.point('main>div', 0.3, 0.3)
  await expect.poll(words).toBe('8:00\ncalls  48\ncalls  41')
  // A cell without a number is gray, and it has nothing to tell.
  await commands.point('main>div', 0.9, 0.3)
  await expect.poll(words).toBe('9:00\ncalls  61')
})

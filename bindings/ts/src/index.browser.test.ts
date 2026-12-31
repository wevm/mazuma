import { bar, type Chart, mount } from '@wevm/sanguine'
import { expect, test } from 'vitest'
import { commands } from 'vitest/browser'
import * as Reader from '../../../test/browser/reader.js'

/** Returns bars that turn red or green above a limit, and change their shape there. */
const make = (limit: number): Chart => {
  const mark = bar({
    shape: ({ height, value, x, y }) =>
      value > limit ? `<path class="own" d="M${x} ${y}h9v${height}h-9z"/>` : null,
    style: ({ value }) => ({ fill: value > limit ? ['#ff0000', '#00ff00'] : '#0000ff' }),
    x: 'month',
    y: 'sales',
  })
  const data = [
    { month: 'Jan', sales: 4 },
    { month: 'Feb', sales: 9 },
    { month: 'Mar', sales: 6 },
  ]
  return { data, marks: [mark] }
}

test('functions replace the paint and the shape of bars, also for the active one', async () => {
  const chart = mount(Reader.addElement(), make(8))
  Reader.onClose(chart.destroy)
  await chart.ready
  await Reader.isStill()
  const fills = () => {
    const shapes = Reader.find('.sanguine>svg').querySelectorAll(':scope>g,:scope>path')
    return [...shapes].map((shape) => getComputedStyle(shape).fill)
  }
  const blue = 'rgb(0, 0, 255)'
  await commands.setMedia({ colorScheme: 'light' })
  expect(fills()).toEqual([blue, 'rgb(255, 0, 0)', blue])
  await commands.setMedia({ colorScheme: 'dark' })
  expect(fills()).toEqual([blue, 'rgb(0, 255, 0)', blue])

  // The active mark is a copy, and it copies the shape of the application.
  await Reader.point(0.5)
  await Reader.reads('Feb9')
  expect(document.querySelectorAll('.sg-cursor .own')).toHaveLength(1)

  await chart.update(make(5))
  await Reader.isStill()
  expect(document.querySelectorAll('.sanguine>svg:not(.sg-cursor) .own')).toHaveLength(2)
})

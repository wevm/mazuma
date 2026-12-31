// What a part reads from charts without straight axes, without a page.

import {
  type Mark,
  polar,
  polarBar,
  polarLine,
  render,
  type Scene,
} from '@wevm/sanguine'
import { expect, test } from 'vite-plus/test'

const data = [
  { cost: 2, month: 'Jan', sales: 4 },
  { cost: 3, month: 'Feb', sales: 9 },
]

/** Returns the values that a reader meets, with one text for each stop. */
function readStops(isSingle: boolean): readonly string[] {
  let seen: Scene | undefined
  const spy: Mark = (scene) => {
    seen = scene
    return () => {}
  }
  const bars = ['sales', 'cost'].map((y) => polarBar({ x: 'month', y }))
  render({ axes: polar({}, { isSingle }), data, marks: [...bars, spy] })
  return seen!.round!.stops.map((stop) => {
    const { readings, title } = stop.read()
    return `${title}: ${readings.map(({ row, text }) => `${text} of row ${row}`).join(', ')}`
  })
}

test('the values of one position answer together', () => {
  expect(readStops(false)).toEqual([
    'Jan: 4 of row 0, 2 of row 0',
    'Feb: 9 of row 1, 3 of row 1',
  ])
})

test('each value answers alone when a chart asks for it', () => {
  expect(readStops(true)).toEqual([
    'Jan: 4 of row 0',
    'Feb: 9 of row 1',
    'Jan: 2 of row 0',
    'Feb: 3 of row 1',
  ])
})

test('the shapes of a radar tell which values they show', () => {
  let seen: Scene | undefined
  const spy: Mark = (scene) => {
    seen = scene
    return () => {}
  }
  render({
    axes: polar({}),
    data,
    marks: [polarLine({ x: 'month', y: 'sales' }), spy],
  })
  const shown = seen!.shapes.map(([, , , , entries]) =>
    entries?.map(({ value }) => value),
  )
  expect(shown.filter(Boolean)).toEqual([[4, 9], [4], [9]])
})

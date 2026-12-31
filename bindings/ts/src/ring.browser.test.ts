import { type Chart, type Moving, mount } from '@wevm/sanguine'
import { expect, test } from 'vitest'
import * as Motion from '../../../test/browser/motion.js'
import * as Reader from '../../../test/browser/reader.js'
import * as Random from '../../../test/fuzz/random.js'
import * as Moves from '../../../test/recharts/moves.js'

type Row = { readonly fees: number; readonly id?: number; readonly way: string }

const toPie = (data: readonly Row[], keys: object = {}): Chart => ({
  data,
  height: 300,
  legend: false,
  marks: [{ gap: 0, label: false, type: 'arc', value: 'fees', ...keys }],
  width: 400,
})

/** Shows a pie whose time moves by hand. */
async function show(chart: Chart, key?: string) {
  const time = Moves.drive()
  Reader.onClose(time.stop)
  const events: Moving[] = []
  const host = Reader.addElement()
  host.style.width = '400px'
  const motion = { enter: false, update: 1, ...(key && { key }) } as const
  const instance = mount(host, chart, { motion, onMotion: (moving) => events.push(moving) })
  Reader.onClose(instance.destroy)
  await instance.ready
  return { chart: instance, events, host, time }
}

const slicesOf = (host: Element) =>
  [...Motion.pictureIn(host).querySelectorAll<SVGPathElement>('path')].filter(
    (path) => path.getAttribute('d') && !path.closest('defs,clipPath'),
  )

/** Returns the degrees of the circle that no slice covers. */
function measureGap(chart: Awaited<ReturnType<typeof show>>['chart'], host: Element): number {
  const [x, y, radius] = chart.data()!.round!.center
  const slices = slicesOf(host)
  const point = Motion.pictureIn(host).createSVGPoint()
  let open = 0
  for (let degree = 0; degree < 720; degree++) {
    // The numbers of a slice have two decimals, so a point on an edge could miss both sides.
    const angle = ((degree / 2 + 0.13) * Math.PI) / 180
    point.x = x + Math.cos(angle) * radius * 0.8
    point.y = y + Math.sin(angle) * radius * 0.8
    if (!slices.some((slice) => slice.isPointInFill(point))) open += 0.5
  }
  return open
}

/** Returns the color of each slice by its name. */
function colorsOf(chart: Awaited<ReturnType<typeof show>>['chart']) {
  return Object.fromEntries(chart.data()!.series.map(([name, , [light]]) => [name, light]))
}

const names = ['Card', 'Bank', 'Cash', 'Wallet', 'Check', 'Wire', 'Gift']

test.each([
  ['sorted', { sort: true }],
  ['in the order of its data', {}],
  ['half open', { end: 0, inner: 0.5, sort: true, start: 180 }],
])('a ring that is %s never opens while its slices change', async (_, keys) => {
  const random = Random.create(11)
  const make = () => {
    const kept = names.filter(() => random.below(4) > 0)
    const order = kept.sort(() => random.below(3) - 1)
    const rows = order.map((way) => ({ fees: 5 + random.below(90), way }))
    return rows.length > 1 ? rows : [{ fees: 5, way: 'Card' }, { fees: 9, way: 'Bank' }]
  }
  const { chart, events, host, time } = await show(toPie(make(), keys))
  const open = 'end' in keys ? 180 : 0
  let ms = 0
  for (let turn = 0; turn < 8; turn++) {
    await chart.update(toPie(make(), keys))
    // Half of the changes come in the middle of the last motion.
    const end = ms + (turn % 2 ? 2_000 : 200)
    for (; ms < end; ms += 40) {
      time.at(ms)
      expect(measureGap(chart, host), `turn ${turn}, ${ms} ms`).toBeLessThanOrEqual(open + 1)
    }
  }
  for (let last = ms; ms < last + 2_000; ms += 40) time.at(ms)
  expect(events.at(-1)?.isMoving).toBe(false)
})

test('a slice keeps its color when a name arrives before it', async () => {
  const rows = [
    { fees: 50, way: 'Card' },
    { fees: 30, way: 'Bank' },
    { fees: 20, way: 'Cash' },
  ]
  const { chart } = await show(toPie(rows))
  const before = colorsOf(chart)
  const [card, ...rest] = rows
  await chart.update(toPie([card!, { fees: 10, way: 'Wire' }, ...rest]))
  expect(colorsOf(chart)).toMatchObject(before)
  const all = Object.values(colorsOf(chart))
  expect(new Set(all).size).toBe(4)

  // A name that leaves gives its color to the next new name.
  await chart.update(toPie([card!, { fees: 10, way: 'Wire' }, rest[1]!]))
  await chart.update(toPie([{ fees: 4, way: 'Gift' }, card!, { fees: 10, way: 'Wire' }, rest[1]!]))
  expect(colorsOf(chart)).toEqual({
    Card: before['Card'],
    Cash: before['Cash'],
    Gift: before['Bank'],
    Wire: all[1],
  })
})

test('a slice with a key keeps its color under another name', async () => {
  const { chart } = await show(
    toPie([
      { fees: 50, id: 1, way: 'Card' },
      { fees: 30, id: 2, way: 'Bank' },
    ]),
    'id',
  )
  const before = colorsOf(chart)
  await chart.update(
    toPie([
      { fees: 10, id: 3, way: 'Wire' },
      { fees: 30, id: 2, way: 'Transfer' },
      { fees: 50, id: 1, way: 'Card' },
    ]),
  )
  const after = colorsOf(chart)
  expect(after['Transfer']).toBe(before['Bank'])
  expect(after['Card']).toBe(before['Card'])
})

test('a new chart has the colors of its order', async () => {
  const rows = names.map((way) => ({ fees: 10, way }))
  const { chart } = await show(toPie(rows))
  const { chart: other } = await show(toPie([...rows].reverse()))
  expect(Object.values(colorsOf(chart))).toEqual(Object.values(colorsOf(other)))
  // An author can fix the order, and two charts then have the same colors.
  const { chart: fixed } = await show({ ...toPie([...rows].reverse()), color_order: names })
  expect(colorsOf(fixed)).toEqual(colorsOf(chart))
})

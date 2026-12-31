import { expect, test } from 'vitest'
import { commands } from 'vitest/browser'
import * as Pointer from '../../../../test/browser/pointer.js'
import * as Reader from '../../../../test/browser/reader.js'
import * as Zoom from '../../../../test/browser/zoom.js'

const { day, days, weeks } = Zoom

const titleOf = (id: string) =>
  document.querySelector(`#${id} .sg-on .sg-panel header`)?.textContent ?? null

/** Returns bars for some names. */
const toBars = (names: readonly string[], sync: object | string) => ({
  axes: { x: { type: 'category' } } as const,
  data: names.map((name, i) => ({ name, value: 10 + i })),
  height: 240,
  marks: [{ type: 'bar', x: 'name', y: 'value' }] as const,
  sync: sync as never,
})

test('every chart of a group shows the active row, and another group does not', async () => {
  await Zoom.show({ ...weeks, sync: 'a' }, 'first')
  await Zoom.show({ ...weeks, sync: { group: 'a' } }, 'second')
  await Zoom.show({ ...weeks, sync: 'b' }, 'other')
  await Pointer.move('#first .sanguine', [300, 150])
  await expect.poll(() => titleOf('first')).toMatch(/^W1\d$/)
  await expect.poll(() => titleOf('second')).toBe(titleOf('first'))
  expect(titleOf('other')).toBeNull()

  await Pointer.move('#second .sanguine', [100, 150])
  await expect.poll(() => titleOf('first')).toMatch(/^W\d$/)
  expect(titleOf('second')).toBe(titleOf('first'))
  await Pointer.leave()
  await expect.poll(() => titleOf('first')).toBeNull()
  expect(titleOf('second')).toBeNull()
})

test('a group finds its positions by row, by value, or by the nearest value', async () => {
  const names = ['2026-01-01', '2026-01-02', '2026-01-06', '2026-01-20']
  const other = ['2026-01-03', '2026-01-06', '2026-01-10', '2026-01-30']
  for (const [match, wanted] of [
    ['index', other],
    ['value', [null, null, '2026-01-06', null]],
    // Two days is the limit, and the last name is ten days away.
    ['nearest', ['2026-01-03', '2026-01-03', '2026-01-06', null]],
  ] as const) {
    const sync =
      match === 'nearest' ? { group: match, match, max_distance: 2 * day } : { group: match, match }
    const first = await Zoom.show(toBars(names, sync), `${match}-first`)
    await Zoom.show(toBars(other, sync), `${match}-second`)
    for (const [i, title] of wanted.entries()) {
      first.chart.select(i)
      await expect.poll(() => titleOf(`${match}-second`), { message: `${match} ${i}` }).toBe(title)
    }
  }
})

test('charts with dates and with names agree on the nearest day', async () => {
  const sync = { group: 'days', match: 'nearest' } as const
  const names = ['2026-01-05', '2026-02-10', '2026-04-01']
  const first = await Zoom.show({ ...days, sync }, 'line')
  await Zoom.show(toBars(names, sync), 'bars')
  first.chart.select(30)
  await expect.poll(() => titleOf('bars')).toBe('2026-02-10')
  first.chart.select(118)
  await expect.poll(() => titleOf('bars')).toBe('2026-04-01')
})

test('the charts of a group always show the same range', async () => {
  const random = Zoom.createRandom(11)
  const shown = [
    await Zoom.show({ ...weeks, sync: 'range' }, 'first'),
    await Zoom.show({ ...weeks, sync: 'range', zoom: true }, 'second'),
    await Zoom.show({ ...weeks, sync: 'range', zoom: { by: [] } }, 'third'),
  ]
  for (let count = 0; count < 15; count++) {
    // The last chart has no gestures, and it only follows.
    const mover = shown[random.below(2)]!
    await Zoom.act(mover, random)
    // The others hear about a range one frame later. They know the last one when the mover rests.
    await Zoom.rest(mover)
    const ranges = []
    for (const one of shown) ranges.push((await Zoom.rest(one)).x)
    for (const range of ranges) {
      expect(range![0]).toBeCloseTo(ranges[0]![0], 6)
      expect(range![1]).toBeCloseTo(ranges[0]![1], 6)
    }
  }
})

test('linked charts tell each other nothing twice', async () => {
  const ids = ['first', 'second', 'third'] as const
  const shown = []
  for (const id of ids) shown.push(await Zoom.show({ ...weeks, sync: 'loop' }, id))
  const messages: Event[] = []
  const listen = (event: Event) => messages.push(event)
  document.addEventListener('sanguine:sync', listen)
  Reader.onClose(() => document.removeEventListener('sanguine:sync', listen))
  shown[0]!.chart.zoom(['W5', 'W9'])
  for (const one of shown) expect(await Zoom.rest(one)).toMatchObject({ x: [4, 8] })
  await Reader.wait(400)
  // Only the first chart sends, and it sends one message for each of its ranges.
  expect(messages.length).toBeLessThanOrEqual(shown[0]!.events.length + 2)
  const count = messages.length
  await Reader.wait(300)
  expect(messages).toHaveLength(count)
})

test('a range follows by value into a chart with other rows', async () => {
  const sync = { group: 'value', match: 'value' } as const
  const late = { ...days, data: (days.data as readonly never[]).slice(20) }
  const first = await Zoom.show({ ...days, sync }, 'first')
  const second = await Zoom.show({ ...late, sync }, 'second')
  first.chart.zoom(['2026-02-01', '2026-03-01'])
  await Zoom.rest(first)
  const { x } = await Zoom.rest(second)
  expect(x).toEqual([Date.UTC(2026, 1, 1), Date.UTC(2026, 2, 1)])
  // A part that the second chart does not have leaves it whole.
  first.chart.zoom(['2026-01-02', '2026-01-10'])
  await Zoom.rest(first)
  expect(await Zoom.rest(second)).toMatchObject({ isZoomed: false })
})

test('a chart that leaves its group frees the others', async () => {
  const low = { ...weeks, height: 220, sync: 'gone' }
  const first = await Zoom.show(low, 'first')
  const second = await Zoom.show(low, 'second')
  await Pointer.move(first.root, [300, 150])
  await expect.poll(() => titleOf('second')).not.toBeNull()
  first.chart.destroy()
  await expect.poll(() => titleOf('second')).toBeNull()

  const third = await Zoom.show(low, 'third')
  const from = Zoom.handleOf(third, 0)
  await Pointer.drag(third.root, from, [from[0] + 120, from[1]], { hold: true })
  await expect.poll(() => second.chart.zoom()!.isZoomed).toBe(true)
  third.chart.destroy()
  // The second chart waits for a moment, and then it answers a pointer again.
  expect(await Zoom.rest(second)).toMatchObject({ isMoving: false, isZoomed: true })
  await commands.mouse(second.root, [['up'], ['move', 300, 120]])
  await expect.poll(() => titleOf('second')).not.toBeNull()
})

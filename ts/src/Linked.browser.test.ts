import { Chart, ChartFile, Marks, Match, Parts, Scale } from 'mazuma'
import { expect, test } from 'vite-plus/test'
import * as Pointer from '../test/browser/pointer.js'
import * as Range from '../test/browser/range.js'
import * as Reader from '../test/browser/reader.js'
import * as Random from '../test/fuzz/random.js'

const day = 864e5

/** Shows a chart of a group, and returns the part that reads it. */
function show(
  chart: Chart.Chart,
  group: string,
  match?: Match.Match,
  ...more: Chart.Part[]
) {
  const reader = Parts.events()
  const host = Reader.addElement()
  host.id = `chart-${document.querySelectorAll('main').length}`
  const parts = [Parts.panel(), ...more, Parts.linked(group, { match }), reader]
  const view = Chart.mount(host, { height: 200, ...chart, parts })
  Reader.onClose(view.destroy)
  return { ...view, ...reader, root: `#${host.id}>div` }
}
const toBars = (names: readonly string[]): Chart.Chart => ({
  data: names.map((name, i) => ({ name, value: 10 + i })),
  marks: [Marks.bar({ x: 'name', y: 'value' })],
})
const weeks = toBars(Array.from({ length: 12 }, (_, i) => `W${i + 1}`))

test('every chart of a group shows the active row, and another group does not', async () => {
  const first = show(weeks, 'a')
  const second = show(weeks, 'a')
  const other = show(weeks, 'b')
  await Pointer.move(first.root, [300, 100])
  await expect.poll(() => first.active()?.title).toMatch(/^W/)
  expect(second.active()?.title).toBe(first.active()!.title)
  expect(other.active()).toBeUndefined()
  await Pointer.move(second.root, [100, 100])
  await expect.poll(() => first.active()?.title).toBe('W2')
  await Pointer.leave()
  await expect.poll(first.active).toBeUndefined()
  expect(second.active()).toBeUndefined()
})

test('a group finds its positions by row, by value, or by the nearest value', () => {
  const names = ['2026-01-01', '2026-01-02', '2026-01-06', '2026-01-20']
  const others = ['2026-01-03', '2026-01-06', '2026-01-10', '2026-01-30']
  for (const [group, match, wanted] of [
    ['row', Match.byRow, others],
    [
      'position',
      Match.byPosition,
      [undefined, undefined, '2026-01-06', undefined],
    ],
    // Two days is the limit, and the last name is ten days away.
    [
      'nearest',
      Match.nearest(2 * day),
      ['2026-01-03', '2026-01-03', '2026-01-06', undefined],
    ],
  ] as const) {
    const first = show(toBars(names), group, match)
    const second = show(toBars(others), group, match)
    for (const [i, title] of wanted.entries()) {
      first.select(i)
      expect(second.active()?.title, `${group} ${i}`).toBe(title)
    }
  }
})

test('charts with dates and with names agree on the nearest day', () => {
  const data = Array.from({ length: 120 }, (_, i) => ({
    day: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10),
    value: i % 7,
  }))
  const days: Chart.Chart = {
    axes: { x: { scale: Scale.time } },
    data,
    marks: [Marks.line({ x: 'day', y: 'value' })],
  }
  const first = show(days, 'days', Match.nearest())
  const second = show(
    toBars(['2026-01-05', '2026-02-10', '2026-04-01']),
    'days',
    Match.nearest(),
  )
  first.select(30)
  expect(second.active()?.title).toBe('2026-02-10')
  first.select(118)
  expect(second.active()?.title).toBe('2026-04-01')
})

test('a chart that leaves its group frees the others', async () => {
  const first = show(weeks, 'gone')
  const second = show(weeks, 'gone')
  first.select(3)
  expect(second.active()?.title).toBe('W4')
  first.destroy()
  await expect.poll(second.active).toBeUndefined()
  second.select(5)
  expect(first.active()).toBeUndefined()
})

test('linked charts tell each other nothing twice', () => {
  const messages: Event[] = []
  const listen = (event: Event) => messages.push(event)
  document.addEventListener('mazuma:linked', listen)
  Reader.onClose(() => document.removeEventListener('mazuma:linked', listen))
  const shown = [0, 1, 2].map(() => show(weeks, 'loop'))
  shown[0]!.select(4)
  shown[0]!.select(4)
  shown[1]!.select(7)
  expect(messages).toHaveLength(2)
  expect(shown.map(({ active }) => active()?.title)).toEqual(['W8', 'W8', 'W8'])
})

test('a chart with a plain tooltip follows too', () => {
  const first = show(weeks, 'plain')
  const host = Reader.addElement()
  Chart.mount(host, {
    ...weeks,
    parts: [Parts.tooltip(), Parts.linked('plain')],
  })
  first.select(2)
  expect(host.textContent).toContain('W3\nvalue')
})

/**
 * Stands for the part that zooms. It keeps the range, and it tells the ones of
 * its reader.
 */
const zooming = () => {
  type Ends = Partial<Record<'x' | 'y', readonly number[]>>
  type Zooming = {
    scene: { zoom?: object | undefined; tracks: object }
    zoom?: ((range: Ends, isMoving: boolean) => void) | undefined
    zoomed?: ((visible: Ends & { isMoving: boolean }) => void) | undefined
  }
  let stage: Zooming
  const seen: Ends[] = []
  const part: Chart.Part = (own) => {
    stage = own as unknown as Zooming
    stage.zoom = (range) => seen.push(range)
    return () => {
      const track = own.scene.tracks['x']!
      const { hi, lo, names } = track
      const full = track.scale.isBand ? [0, names.size - 1] : [lo, hi]
      stage.scene.zoom = { axes: [{ full, name: 'x', track }] }
    }
  }
  const zoom = (x: readonly number[]) => stage.zoomed!({ isMoving: false, x })
  return Object.assign(part, { seen, zoom })
}

test('a range follows by row, by value, and by the nearest value', () => {
  const names = ['2026-01-01', '2026-01-02', '2026-01-06', '2026-01-20']
  const others = ['2026-01-02', '2026-01-06', '2026-01-07']
  for (const [group, match, wanted] of [
    ['range-row', Match.byRow, [{ x: [1, 2] }]],
    ['range-position', Match.byPosition, [{ x: [0, 1] }]],
    ['range-nearest', Match.nearest(), [{ x: [0, 1] }]],
  ] as const) {
    const [first, second] = [zooming(), zooming()]
    show(toBars(names), group, match, first)
    show(toBars(others), group, match, second)
    first.zoom([1, 2])
    expect(second.seen, group).toEqual(wanted)
    expect(first.seen).toEqual([])
  }
  // An end that the second chart does not know leaves its range alone.
  const [first, second] = [zooming(), zooming()]
  show(toBars(names), 'unknown', Match.byPosition, first)
  show(toBars(others), 'unknown', Match.byPosition, second)
  first.zoom([0, 2])
  expect(second.seen).toEqual([])
})

test.each([1, 2, 3])(
  'random gestures give every chart of a group the same range, seed %i',
  async (seed) => {
    const random = Random.create(seed)
    const shown = ['first', 'second', 'third'].map((id, i) =>
      Range.show(
        {
          ...Range.days,
          axes: Range.over(),
          marks: [Marks[i ? 'area' : 'line']({ x: 'day', y: 'sales' })],
        },
        id,
        Range.controls,
        [Parts.linked(`days-${seed}`)],
      ),
    )
    for (let count = 0; count < 12; count++) {
      // One chart leaves the page, and the others stay together.
      if (count === 8) shown.pop()!.chart.destroy()
      const own = random.pick(shown)
      const kind = await Range.act(own, random)
      const { x } = await Range.rest(own)
      for (const other of shown) {
        const { x: same } = await Range.rest(other)
        for (const [i, end] of same!.entries())
          expect(Math.abs(end - x![i]!), `${count} ${kind}`).toBeLessThan(1)
      }
    }
  },
)

test('a chart file names its group', () => {
  const file = {
    data: weeks.data,
    marks: [{ type: 'bar', x: 'name', y: 'value' }],
    sync: { group: 'file', match: 'value' },
  }
  const first = show(weeks, 'file', Match.byPosition)
  const host = Reader.addElement()
  Chart.mount(host, ChartFile.parse(file))
  first.select(1)
  expect(host.innerText).toContain('W2')
  expect(() => ChartFile.parse({ ...file, sync: { match: 'index' } })).toThrow(
    'sync',
  )
  expect(() =>
    ChartFile.parse({ ...file, sync: { group: 'a', max_distance: 2 } }),
  ).toThrow('max_distance')
})

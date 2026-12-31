import * as React from 'react'
import { type Chart, type Drawn, type Moment, type Moving, mount } from '@wevm/sanguine'
import { Bar, Chart as Component } from '@wevm/sanguine/react'
import { expect, test } from 'vitest'
import * as Motion from '../../../test/browser/motion.js'
import * as Reader from '../../../test/browser/reader.js'
import * as Moves from '../../../test/recharts/moves.js'

const rows = [
  { name: 'Ada', value: 40 },
  { name: 'Ben', value: 80 },
  { name: 'Cy', value: 60 },
  { name: 'Dee', value: 30 },
]

type Rows = typeof rows

/** Adds to each value, so that every mark moves. */
const grow = (data: Rows, by: number) => data.map((row) => ({ ...row, value: row.value + by }))

/** Shows a chart whose time moves by hand. */
async function show(chart: Chart) {
  const time = Moves.drive()
  Reader.onClose(time.stop)
  const events: Moving[] = []
  const host = Reader.addElement()
  const instance = mount(host, chart, {
    motion: { enter: false, update: 1 },
    onMotion: (moving) => events.push(moving),
  })
  Reader.onClose(instance.destroy)
  await instance.ready
  return { chart: instance, events, host, time }
}

/** Fades the old dots out and the new ones in, as an example of Recharts does. */
const fade = ({ from, progress, to }: Moment<'dot'>) => [
  ...(from ? [{ ...from, opacity: 1 - progress }] : []),
  ...(to ? [{ ...to, opacity: progress }] : []),
]

const kinds: Readonly<Record<string, (data: Rows) => Chart>> = {
  bars: (data) => ({ data, legend: false, marks: [{ type: 'bar', x: 'name', y: 'value' }] }),
  dots: (data) => ({
    data: data.map((row, i) => ({ ...row, at: i })),
    marks: [{ type: 'dot', x: 'at', y: 'value' }],
  }),
  'dots of a function': (data) => ({
    data: data.map((row, i) => ({ ...row, at: i })),
    marks: [{ motion: fade, type: 'dot', x: 'at', y: 'value' }],
  }),
  'bars of a function': (data) => ({
    data,
    legend: false,
    marks: [
      {
        motion: ({ from, progress, to }) => (to ? undefined : { ...from!, opacity: 1 - progress }),
        type: 'bar',
        x: 'name',
        y: 'value',
      },
    ],
  }),
  slices: (data) => ({
    data,
    legend: false,
    marks: [{ label: false, type: 'arc', value: 'value' }],
  }),
  stages: (data) => ({ data, marks: [{ type: 'funnel', value: 'value' }] }),
}

type Seen = { readonly box: readonly number[]; readonly opacity: number }

/** Returns the marks that a reader sees, with their boxes. */
function look(host: Element, selector = 'path,circle'): readonly Seen[] {
  const shapes = [...Motion.pictureIn(host).querySelectorAll<SVGGraphicsElement>(selector)]
  return shapes.flatMap((shape) => {
    if (shape.closest('defs,clipPath')) return []
    const { height, width, x, y } = shape.getBBox()
    const opacity = Number(shape.closest('[opacity]')?.getAttribute('opacity') ?? 1)
    return opacity > 0.02 && width > 0.5 && height > 0.5
      ? [{ box: [x, y, width, height], opacity }]
      : []
  })
}

/** Returns the marks that have no partner at the same place with the same opacity. */
function findLost(before: readonly Seen[], after: readonly Seen[]): readonly Seen[] {
  const free = [...after]
  return before.filter(({ box, opacity }) => {
    const at = free.findIndex(
      (other) =>
        Math.abs(other.opacity - opacity) < 0.03 &&
        other.box.every((value, i) => Math.abs(value - box[i]!) < 1),
    )
    if (at >= 0) free.splice(at, 1)
    return at < 0
  })
}

test.each(Object.entries(kinds))(
  '%s that leave stay on their way when another change arrives',
  async (_, toChart) => {
    const { chart, events, host, time } = await show(toChart(rows))
    await chart.update(toChart(grow(rows.slice(0, 3), 2)))
    for (let ms = 0; ms <= 200; ms += 20) time.at(ms)
    for (const next of [grow(rows.slice(0, 3), 9), grow(rows.slice(1, 3), 4)]) {
      const before = look(host)
      expect(before.length).toBeGreaterThanOrEqual(3)
      await chart.update(toChart(next))
      expect(findLost(before, look(host))).toEqual([])
      for (let ms = 220; ms <= 300; ms += 20) time.at(ms)
    }
    for (let ms = 320; ms < 3_000; ms += 20) time.at(ms)
    expect(events.at(-1)?.isMoving).toBe(false)
    expect(Motion.pictureIn(host).querySelector('g')).toBeNull()
  },
)

test('an element of an application leaves on its way after a first drawing at rest', async () => {
  let setRows = (_: Rows) => {}
  const Column = ({ height, width, x, y }: Drawn<'bar'>) => (
    <rect className="own" {...{ height, width, x, y }} />
  )
  function App() {
    const [data, set] = React.useState(rows)
    setRows = set
    return (
      <Component data={data} motion={{ enter: false, update: 0.3 }}>
        <Bar shape={(bar) => <Column {...bar} />} x="name" y="value" />
      </Component>
    )
  }
  await Reader.render(<App />)
  const count = () => document.querySelectorAll('.own').length
  await expect.poll(count).toBe(4)
  await Reader.wait(50)
  setRows(rows.slice(0, 3))
  await expect.poll(() => document.querySelector('.sanguine>svg>g:not([fill]) .own')).not.toBeNull()
  for (let frame = 0; frame < 3; frame++) await Reader.nextFrame()
  expect(count()).toBe(4)
  await expect.poll(count).toBe(3)
})

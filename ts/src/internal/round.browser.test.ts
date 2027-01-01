import {
  Arc,
  Axes,
  Chart,
  Drill,
  Flow,
  Funnel,
  Keys,
  Label,
  Needle,
  PolarBar,
  PolarLine,
  Sunburst,
  Tooltip,
  Treemap,
} from '@wevm/sanguine'
import type { Mark } from '@wevm/sanguine'
import { expect, test } from 'vite-plus/test'
import { commands, userEvent } from 'vite-plus/test/browser'
import * as Reader from '../../test/browser/reader.js'

const parts = [Tooltip.create(), Keys.create()]
const data = [
  { fees: 50, method: 'Card' },
  { fees: 30, method: 'Bank' },
  { fees: 20, method: 'Cash' },
]
const modules = {
  children: [
    {
      children: [
        { name: 'dom', value: 130 },
        { name: 'core', value: 70 },
      ],
      name: 'react',
    },
    {
      children: [
        { name: 'scale', value: 60 },
        { name: 'paint', value: 40 },
      ],
      name: 'charts',
    },
  ],
  name: 'app',
}
const links = [
  { source: 'Card', target: 'Accepted', value: 40 },
  { source: 'Bank', target: 'Accepted', value: 20 },
  { source: 'Accepted', target: 'Settled', value: 60 },
]

function show(
  chart: Omit<Chart.Chart, 'data'> & Partial<Pick<Chart.Chart, 'data'>>,
) {
  const view = Chart.mount(Reader.addElement(), {
    data,
    height: 300,
    parts,
    ...chart,
  })
  Reader.onClose(view.destroy)
  return view
}

const panel = () => Reader.find<HTMLElement>('main>div>div')
/** Returns the visible words of the tooltip, or nothing. */
const words = () => (panel().style.opacity === '1' ? panel().textContent : '')

/** Points at the middle of a shape, or at another share of its box. */
async function point(shape: Element, across = 0.5, down = 0.5) {
  const root = Reader.find('main>div').getBoundingClientRect()
  const box = shape.getBoundingClientRect()
  const left = (box.left + box.width * across - root.left) / root.width
  await commands.point(
    'main>div',
    left,
    (box.top + box.height * down - root.top) / root.height,
  )
}

const shapes = (selector: string) => [
  ...document.querySelectorAll<SVGElement>(`main svg>${selector}`),
]
const texts = () => shapes('text').map((text) => text.textContent)

const kinds: readonly (readonly [
  name: string,
  mark: Mark.Mark,
  titles: readonly string[],
])[] = [
  [
    'a pie',
    Arc.create({ names: 'method', value: 'fees' }),
    ['Card', 'Bank', 'Cash'],
  ],
  [
    'a funnel',
    Funnel.create({ names: 'method', value: 'fees' }),
    ['Card', 'Bank', 'Cash'],
  ],
  [
    'a treemap',
    Treemap.create({ data: modules }),
    ['react', 'dom', 'core', 'charts', 'scale', 'paint'],
  ],
  [
    'a sunburst',
    Sunburst.create({ data: modules }),
    ['react', 'dom', 'core', 'charts', 'scale', 'paint'],
  ],
  [
    'a flow',
    Flow.create({ data: links }),
    [
      'Card → Accepted',
      'Bank → Accepted',
      'Accepted → Settled',
      'Card',
      'Accepted',
      'Bank',
      'Settled',
    ],
  ],
]

test.for(kinds)(
  'the keys read all of %s, and Escape leaves it',
  async ([, mark, titles]) => {
    show({ marks: [mark] })
    await userEvent.tab()
    await userEvent.keyboard('{Home}')
    for (const title of titles) {
      await expect.poll(() => words()?.split('\n')[0]).toBe(title)
      await userEvent.keyboard('{ArrowRight}')
    }
    await userEvent.keyboard('{Escape}')
    expect(words()).toBe('')
  },
)

test.for(kinds)(
  'a pointer on a shape of %s reads its value',
  async ([name, mark, titles]) => {
    show({ marks: [mark] })
    // The first shape is the card. A branch lies behind its children, so they
    // answer for it.
    const drawn = shapes('path, rect')
      .slice(1)
      .filter((shape) => shape instanceof SVGGeometryElement)
    expect(drawn).toHaveLength(titles.length)
    for (const [i, shape] of drawn.entries()) {
      if (/treemap/.test(name) && i % 3 === 0) continue
      if (/sunburst|pie/.test(name)) continue
      await point(shape)
      await expect.poll(() => words()?.split('\n')[0]).toBe(titles[i])
      expect(shape.style.opacity).toBe('1')
    }
  },
)

test('the slice below the pointer answers, and not the one with the nearest middle', async () => {
  show({ marks: [Arc.create({ inner: 0.2, names: 'method', value: 'fees' })] })
  const [ring] = shapes('path')
  // The first slice fills the right half of the circle, and its edge lies near
  // the last slice.
  await point(ring!, 0.12, 0.08)
  await expect.poll(words).toBe('Card\nfees  50')
  expect(shapes('path').map(({ style }) => style.opacity)).toEqual([
    '1',
    '0.32',
    '0.32',
  ])
  await commands.point('main>div', 0.02, 0.98)
  await expect.poll(words).toBe('Bank\nfees  30')
})

test('a link answers along its line alone', async () => {
  show({ marks: [Flow.create({ data: links, label: Label.flow() })] })
  const [link] = shapes('path')
  await point(link!)
  await expect.poll(words).toBe('Card → Accepted\nValue  40')
})

test('a needle has no value of its own, and the gauge answers', async () => {
  const circle = { end: 0, start: 180 }
  show({
    marks: [
      Arc.create({ ...circle, inner: 0.5, names: 'method', value: 'fees' }),
      Needle.create({ ...circle, value: 70 }),
    ],
  })
  await userEvent.tab()
  await userEvent.keyboard('{End}')
  await expect.poll(words).toBe('Cash\nfees  20')
})

test('the nearest angle of a radar and the nearest ring answer with every value', async () => {
  const skills = [
    { a: 80, b: 60, skill: 'Speed' },
    { a: 90, b: 50, skill: 'Range' },
    { a: 60, b: 72, skill: 'Price' },
    { a: 40, b: 30, skill: 'Safety' },
  ]
  const radar = show({
    axes: Axes.polar(),
    data: skills,
    marks: [PolarLine.create({ x: 'skill', y: ['a', 'b'] })],
  })
  for (const [left, top, title] of [
    [0.5, 0.05, 'Speed\na  80\nb  60'],
    [0.95, 0.5, 'Range\na  90\nb  50'],
    [0.5, 0.95, 'Price\na  60\nb  72'],
    [0.05, 0.5, 'Safety\na  40\nb  30'],
  ] as const) {
    await commands.point('main>div', left, top)
    await expect.poll(words).toBe(title)
  }
  radar.destroy()
  document.body.replaceChildren()

  show({
    axes: Axes.polar({}, { angle: 'y' }),
    marks: [PolarBar.create({ x: 'method', y: 'fees' })],
  })
  const rings = shapes('path[fill]:not([fill=none])')
  await point(rings.at(-1)!, 0.02, 0.15)
  await expect.poll(words).toBe('Cash\nfees  20')
  await commands.point('main>div', 0.5, 0.02)
  await expect.poll(words).toBe('Card\nfees  50')
})

test('a click and Enter open a branch, and its name and Backspace lead back', async () => {
  const open = Drill.create()
  show({
    marks: [Treemap.create({ data: modules, drill: open })],
    parts: [Tooltip.create(), open, Keys.create()],
  })
  expect(texts()).toEqual(['app', 'react', 'charts'])
  const first = texts()
  await commands.clickAt('main>div', 0.1, 0.6)
  await expect.poll(texts).toEqual(['app', '›', 'react'])
  await commands.clickAt('main>div', 0.05, 0.1)
  await expect.poll(texts).toEqual(first)

  await userEvent.tab()
  await userEvent.keyboard('{End}{Enter}')
  await expect.poll(texts).toEqual(['app', '›', 'charts'])
  await userEvent.keyboard('{Backspace}')
  await expect.poll(texts).toEqual(first)
})

test('new data closes the open branch', async () => {
  const chart = () => {
    const open = Drill.create([1])
    return {
      data: [],
      marks: [Sunburst.create({ data: modules, drill: open })],
      parts: [Tooltip.create(), open],
    }
  }
  const view = show(chart())
  expect(texts()).toEqual(['app', '›', 'charts'])
  view.update({
    data: [],
    height: 300,
    marks: [Sunburst.create({ data: modules })],
  })
  expect(texts()).toEqual([])
})

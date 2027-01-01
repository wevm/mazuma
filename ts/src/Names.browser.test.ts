import {
  Bar,
  Chart,
  ChartFile,
  Events as Events_,
  Label,
  Legend,
  Line,
  Names,
  Panel,
} from '@wevm/sanguine'
import { afterAll, beforeAll, expect, test } from 'vite-plus/test'
import { commands, page, userEvent } from 'vite-plus/test/browser'
import * as Pointer from '../test/browser/pointer.js'
import * as Reader from '../test/browser/reader.js'
import * as Events from '../test/recharts/events.js'

const root = 'main>div'
const buttonOf = (name: string) => `main [role=toolbar] [aria-label="${name}"]`

function show(chart: Chart.Chart, options: Names.create.Options = {}) {
  const host = Reader.addElement()
  host.style.width = `${chart.width ?? 640}px`
  const reader = Events_.create()
  const parts = [
    ...(chart.parts ?? [Panel.create()]),
    Names.create(options),
    reader,
  ]
  const view = Chart.mount(host, { ...chart, parts })
  Reader.onClose(view.destroy)
  return { ...view, ...reader }
}

/** Does what a step of a recording says. */
async function act({ do: kind, name }: Events.Named): Promise<void> {
  if (name === null) return Pointer.move(root, [300, 150])
  if (kind === 'click') return commands.clickAt(buttonOf(name), 0.5, 0.5)
  await commands.point(buttonOf(name), 0.5, 0.5)
}

/** Names the marks of an example, and draws its legend. */
const toFile = (
  example: Parameters<typeof Events.read>[0],
  names: readonly string[],
) => {
  const { chart } = Events.read(example)
  const marks = chart.marks.map((mark, i) => ({ ...mark, name: names[i] }))
  return { ...chart, legend: true, marks }
}

const picture = () => Reader.find('main>div>svg:last-child')
/** Returns the opacity of each line, by the names of the series. */
const linesOf = (names: readonly string[]) =>
  Object.fromEntries(
    [...picture().querySelectorAll(':scope>path[fill=none]')].map((path, i) => [
      names[i],
      Number(getComputedStyle(path).opacity),
    ]),
  )

beforeAll(() => page.viewport(960, 800))
afterAll(() => page.viewport(688, 800))

test('a name in the legend makes the other line pale as in Recharts', async () => {
  const keys = ['pv', 'uv']
  const file = toFile('Legend__LegendEffectOpacity', keys)
  const chart = ChartFile.parse({ ...file, theme: { hover: { veil: 0.5 } } })
  show(chart)
  for (const step of Events.legends.opacities) {
    await act(step)
    await expect.poll(() => linesOf(keys)).toEqual(step.opacity)
  }
})

test('a function draws the chart again for each name, as in Recharts', async () => {
  const keys = ['x', 'y', 'z']
  const file = toFile('BarChart__MixBarChart', keys)
  const colors: Record<string, string> = {
    x: '#8884d8',
    y: '#82ca9d',
    z: '#ffc658',
  }
  let focused: string | undefined
  let isLocked = false
  const paint = () =>
    ChartFile.parse({
      ...file,
      marks: file.marks.map((mark) => {
        const isPale = focused !== undefined && focused !== mark.name
        return {
          ...mark,
          fill: { color: isPale ? '#eeeeee' : colors[mark.name!] },
        }
      }),
    })
  const view = show(paint(), {
    focus: false,
    run({ name, type }) {
      // The example has these rules in its code.
      if (type === 'click') {
        isLocked = focused !== name || !isLocked
        focused = isLocked ? name : undefined
      } else if (!isLocked) focused = type === 'enter' ? name : undefined
      view.update(paint())
    },
  })
  const read = () => {
    const fills = [...picture().querySelectorAll(':scope>path')].map(
      (path) => path.getAttribute('fill')!.match(/#\w{6}/)![0],
    )
    const count = fills.length / 3
    return Object.fromEntries(keys.map((key, i) => [key, fills[i * count]!]))
  }
  for (const step of Events.legends.fills) {
    await act(step)
    const wanted = Object.entries(step.fill!).map(([key, fill]) => [
      key,
      fill.toLowerCase(),
    ])
    await expect
      .poll(read, { message: JSON.stringify(step) })
      .toEqual(Object.fromEntries(wanted))
  }
})

test('a function moves the line of a name below the others, as in Recharts', async () => {
  const keys = ['uv', 'pv', 'amt']
  const file = toFile('LineChart__DynamicZIndexLineChart', keys)
  let entered: string | undefined
  const paint = () =>
    ChartFile.parse({
      ...file,
      marks: file.marks.map((mark) => {
        const isOwn = entered === mark.name
        return { ...mark, layer: isOwn ? -1 : 0, opacity: isOwn ? 0.5 : 1 }
      }),
    })
  const view = show(paint(), {
    focus: false,
    run({ name, type }) {
      entered = type === 'leave' ? undefined : name
      view.update(paint())
    },
  })
  const colors = ChartFile.parse(file).theme!.series.map(([light]) => light)
  const read = () => {
    const lines = [...picture().querySelectorAll(':scope>path[fill=none]')].map(
      (path) => {
        const [, light = '', alpha = 'ff'] =
          path.getAttribute('stroke')!.match(/(#\w{6})(\w\w)?/) ?? []
        const own = file.marks.findIndex((mark, i) => {
          const { color } =
            (mark as { stroke?: { color?: string | undefined } | undefined })
              .stroke ?? {}
          return (color?.toLowerCase() ?? colors[i]) === light
        })
        const opacity = Number(
          path.getAttribute('stroke-opacity') ?? parseInt(alpha, 16) / 255,
        )
        return [keys[own], Math.round(opacity * 10) / 10] as const
      },
    )
    return { lowest: lines[0]![0], opacity: Object.fromEntries(lines) }
  }
  for (const step of Events.legends.layers) {
    await act(step)
    await expect.poll(read).toMatchObject({
      ...(step.lowest && { lowest: step.lowest }),
      opacity: step.opacity,
    })
  }
})

const chart: Chart.Chart = {
  data: [
    { cost: 20, month: 'Jan', profit: 20, sales: 40 },
    { cost: 50, month: 'Feb', profit: 30, sales: 80 },
    { cost: 45, month: 'Mar', profit: 15, sales: 60 },
  ],
  legend: Legend.create(),
  marks: [Line.create({ x: 'month', y: ['sales', 'cost', 'profit'] })],
}
const keys = ['sales', 'cost', 'profit']
const read = () => linesOf(keys)
const full = { cost: 1, profit: 1, sales: 1 }

test('a click keeps a name, and the panel leaves', async () => {
  const { active } = show(chart)
  await commands.point(root, 0.5, 0.5)
  await expect.poll(active).toBeDefined()
  await commands.point(buttonOf('sales'), 0.5, 0.5)
  await expect.poll(() => read()['cost']).toBeLessThan(0.4)
  expect(read()).toMatchObject({ sales: 1 })
  // The names lie beside the plot, so the panel leaves.
  expect(active()).toBeUndefined()

  await commands.clickAt(buttonOf('sales'), 0.5, 0.5)
  await commands.point(root, 0.5, 0.5)
  await Reader.wait(50)
  expect(read()['cost']).toBeLessThan(0.4)
  expect(Reader.find(buttonOf('sales')).ariaPressed).toBe('true')
  await commands.clickAt(buttonOf('sales'), 0.5, 0.5)
  await commands.point(root, 0.5, 0.5)
  await expect.poll(read).toEqual(full)
})

test('the keys reach each name, and Escape frees the chart', async () => {
  const seen: Names.Named[] = []
  show(chart, { run: (named) => seen.push(named) })
  await userEvent.tab()
  expect(document.activeElement).toBe(Reader.find(buttonOf('sales')))
  await userEvent.keyboard('{ArrowRight}')
  expect(document.activeElement).toBe(Reader.find(buttonOf('cost')))
  await expect.poll(() => read()['sales']).toBeLessThan(0.4)
  await userEvent.keyboard('{Enter}')
  await userEvent.keyboard('{End}')
  expect(document.activeElement).toBe(Reader.find(buttonOf('profit')))
  expect(seen.map(({ name, type }) => `${name} ${type}`)).toEqual([
    'sales enter',
    'sales leave',
    'cost enter',
    'cost click',
    'cost leave',
    'profit enter',
  ])
  // The name that Enter chose stays when the focus leaves.
  ;(document.activeElement as HTMLElement).blur()
  await expect.poll(() => read()['cost']).toBe(1)
  await expect.poll(() => read()['profit']).toBeLessThan(0.4)
  Reader.find<HTMLElement>(buttonOf('cost')).focus()
  await userEvent.keyboard('{Escape}')
  ;(document.activeElement as HTMLElement).blur()
  await expect.poll(read).toEqual(full)
})

test('new data keeps the name that a click chose, and a label follows its bar', async () => {
  const own = {
    ...chart,
    marks: [
      Bar.create({ label: Label.create(), x: 'month', y: ['sales', 'cost'] }),
    ],
  }
  const { update } = show(own)
  await commands.clickAt(buttonOf('cost'), 0.5, 0.5)
  await commands.point(root, 0.5, 0.5)
  update({ ...own, data: chart.data.slice(1) })
  const paleOf = (selector: string) =>
    [...picture().querySelectorAll(selector)].map(
      (shape) => Number(getComputedStyle(shape).opacity) < 0.4,
    )
  await expect
    .poll(() => paleOf(':scope>path'))
    .toEqual([true, true, false, false])
  await expect
    .poll(() => paleOf('[font-weight="600"]'))
    .toEqual([true, true, false, false])
})

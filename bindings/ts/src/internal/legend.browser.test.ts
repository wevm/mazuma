import { type Chart, mount, type Named } from '@wevm/sanguine'
import { hydrate } from '@wevm/sanguine/client'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { commands, page, userEvent } from 'vitest/browser'
import * as Pointer from '../../../../test/browser/pointer.js'
import * as Reader from '../../../../test/browser/reader.js'
import * as Events from '../../../../test/recharts/events.js'

type Marks = Chart['marks']

/** Shows a chart that stands still. */
async function show(chart: Chart, options: mount.Options = {}) {
  const host = Reader.addElement()
  host.style.width = `${chart.width ?? 640}px`
  const instance = mount(host, chart, { motion: false, ...options })
  Reader.onClose(instance.destroy)
  await instance.ready
  return instance
}

const buttonOf = (name: string) => `.sg-names [aria-label="${name}"]`

/** Does what a step of a recording says. */
async function act({ do: kind, name }: Events.Named): Promise<void> {
  if (name === null) return Pointer.move('.sanguine', [300, 150])
  if (kind === 'click') return commands.clickAt(buttonOf(name), 0.5, 0.5)
  await commands.point(buttonOf(name), 0.5, 0.5)
}

/** Returns a value of the paint of each mark, by the name of its series. */
function paintOf(chart: Awaited<ReturnType<typeof show>>, property: 'fill' | 'opacity') {
  const { children } = Reader.find('.sanguine>svg')
  const { parts = [], series } = chart.data()!
  return Object.fromEntries(
    parts.map(([place, , , own]) => {
      const value = getComputedStyle(children[place]!)[property]
      return [series[own]![0], property === 'opacity' ? Number(value) : value]
    }),
  )
}

beforeAll(() => page.viewport(960, 800))
afterAll(() => page.viewport(688, 800))

/** Names the marks of an example, and draws its legend. */
const name = (example: Parameters<typeof Events.read>[0], names: readonly string[]) => {
  const { chart } = Events.read(example)
  const marks = chart.marks.map((mark, i) => ({ ...mark, name: names[i] })) as Marks
  return { ...chart, legend: true, marks }
}

test('a name in the legend makes the other line pale as in Recharts', async () => {
  const chart = name('Legend__LegendEffectOpacity', ['pv', 'uv'])
  let entered: string | undefined
  const paint = (): Chart => ({
    ...chart,
    marks: chart.marks.map((mark) => {
      const isPale = entered !== undefined && entered !== (mark as { name?: string }).name
      return { ...mark, opacity: isPale ? 0.5 : 1 }
    }) as Marks,
  })
  const instance = await show(paint(), {
    onLegend({ name, type }) {
      entered = type === 'leave' ? undefined : name
      void instance.update(paint())
    },
  })
  const read = () =>
    Object.fromEntries(
      [...document.querySelectorAll('.sanguine>svg>path[fill="none"]')].map((path, i) => [
        ['pv', 'uv'][i],
        Number(path.getAttribute('stroke-opacity') ?? 1),
      ]),
    )
  for (const step of Events.legends.opacities) {
    await act(step)
    await expect.poll(read).toEqual(step.opacity)
  }
})

test('a name in the legend moves its line below the others as in Recharts', async () => {
  const names = ['uv', 'pv', 'amt']
  const chart = name('LineChart__DynamicZIndexLineChart', names)
  let entered: string | undefined
  const paint = (): Chart => ({
    ...chart,
    marks: chart.marks.map((mark) => {
      const isOwn = entered === (mark as { name?: string }).name
      return { ...mark, layer: isOwn ? -1 : 0, opacity: isOwn ? 0.5 : 1 }
    }) as Marks,
  })
  const instance = await show(paint(), {
    onLegend({ name, type }) {
      entered = type === 'leave' ? undefined : name
      void instance.update(paint())
    },
  })
  const read = () => {
    const { parts = [], series } = instance.data()!
    const { children } = Reader.find('.sanguine>svg')
    const lines = parts.map(([place, , , own]) => {
      const opacity = Number(children[place]!.getAttribute('stroke-opacity') ?? 1)
      return [series[own]![0], opacity] as const
    })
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

test('a click in the legend keeps the color of its bars as in Recharts', async () => {
  const chart = name('BarChart__MixBarChart', ['x', 'y', 'z'])
  const colors: Record<string, string> = { x: '#8884D8', y: '#82CA9D', z: '#FFC658' }
  let focused: string | undefined
  let isLocked = false
  const paint = (): Chart => ({
    ...chart,
    marks: chart.marks.map((mark) => {
      const { name = '' } = mark as { name?: string }
      const isPale = focused !== undefined && focused !== name
      return { ...mark, fill: { color: isPale ? '#EEEEEE' : colors[name] } }
    }) as Marks,
  })
  const instance = await show(paint(), {
    onLegend({ name, type }) {
      // The example has these rules in its code.
      if (type === 'click') {
        isLocked = focused !== name || !isLocked
        focused = isLocked ? name : undefined
      } else if (!isLocked) focused = type === 'enter' ? name : undefined
      void instance.update(paint())
    },
  })
  const toHex = (color: string) => {
    const parts = (color.match(/\d+/g) ?? []).map((part) => Number(part).toString(16))
    return `#${parts.map((part) => part.padStart(2, '0')).join('')}`
  }
  const read = () =>
    Object.fromEntries(
      Object.entries(paintOf(instance, 'fill')).map(([key, fill]) => [key, toHex(String(fill))]),
    )
  for (const step of Events.legends.fills) {
    await act(step)
    await expect.poll(read, { message: JSON.stringify(step) }).toEqual(step.fill)
  }
})
const chart: Chart = {
  data: [
    { cost: 20, month: 'Jan', profit: 20, sales: 40 },
    { cost: 50, month: 'Feb', profit: 30, sales: 80 },
    { cost: 45, month: 'Mar', profit: 15, sales: 60 },
  ],
  legend: { focus: true },
  marks: [{ label: true, type: 'line', x: 'month', y: ['sales', 'cost', 'profit'] }],
}
const full = { cost: 1, profit: 1, sales: 1 }

test.each(['browser', 'server'])('a chart of a %s answers without a new drawing', async (host) => {
  const instance = await (async () => {
    if (host === 'browser') return show(chart)
    const element = Reader.addElement()
    element.innerHTML = await commands.renderChart(chart)
    const own = hydrate(element)
    Reader.onClose(own.destroy)
    await own.ready
    return own
  })()
  const before = Reader.find('.sanguine>svg').outerHTML
  const read = () => paintOf(instance, 'opacity')
  await Reader.point(0.5)
  await expect.poll(instance.active).not.toBeNull()
  await commands.point(buttonOf('sales'), 0.5, 0.5)
  await expect.poll(() => read()['cost']).toBeLessThan(0.6)
  await expect.poll(() => read()['profit']).toBeLessThan(0.6)
  expect(read()['sales']).toBe(1)
  // The names lie beside the plot, so the tooltip leaves.
  expect(instance.active()).toBeNull()

  await commands.clickAt(buttonOf('sales'), 0.5, 0.5)
  await Reader.point(0.5)
  await Reader.wait(50)
  expect(read()['cost']).toBeLessThan(0.6)
  expect(Reader.find(buttonOf('sales')).getAttribute('aria-pressed')).toBe('true')
  await commands.clickAt(buttonOf('sales'), 0.5, 0.5)
  await Reader.point(0.5)
  await expect.poll(read).toEqual(full)
  const clean = (html: string) => html.replaceAll(/ class="[^"]*"/g, '')
  expect(clean(Reader.find('.sanguine>svg').outerHTML)).toBe(clean(before))
})

test('the keys reach each name, and Escape frees the chart', async () => {
  const seen: Named[] = []
  const instance = await show(chart, { onLegend: (named) => seen.push(named) })
  const read = () => paintOf(instance, 'opacity')
  await userEvent.keyboard('{Tab}{Tab}')
  expect(document.activeElement?.getAttribute('aria-label')).toBe('sales')
  await userEvent.keyboard('{ArrowRight}')
  expect(document.activeElement?.getAttribute('aria-label')).toBe('cost')
  await expect.poll(() => read()['sales']).toBeLessThan(0.6)
  await userEvent.keyboard('{Enter}')
  await userEvent.keyboard('{End}')
  expect(document.activeElement?.getAttribute('aria-label')).toBe('profit')
  expect(seen.map(({ name, type }) => `${name} ${type}`)).toEqual([
    'sales enter',
    'sales leave',
    'cost enter',
    'cost click',
    'cost leave',
    'profit enter',
  ])
  // The name that Enter chose stays when the focus leaves.
  await userEvent.keyboard('{Tab}')
  await expect.poll(() => read()['cost']).toBe(1)
  expect(read()['profit']).toBeLessThan(0.6)
  Reader.find<HTMLElement>(buttonOf('cost')).focus()
  await userEvent.keyboard('{Escape}')
  ;(document.activeElement as HTMLElement).blur()
  await expect.poll(read).toEqual(full)
})

test('new data keeps the name that a click chose', async () => {
  const instance = await show(chart)
  await commands.clickAt(buttonOf('cost'), 0.5, 0.5)
  await Reader.point(0.5)
  const data = (chart.data as readonly object[]).slice(1) as NonNullable<Chart['data']>
  await instance.update({ ...chart, data })
  await expect.poll(() => paintOf(instance, 'opacity')['sales']).toBeLessThan(0.6)
  expect(paintOf(instance, 'opacity')['cost']).toBe(1)
})
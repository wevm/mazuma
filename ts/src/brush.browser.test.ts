import type { Zoomed } from '@wevm/sanguine'
import { beforeEach, expect, test } from 'vitest'
import { page } from 'vitest/browser'
import * as Marks from '../../test/browser/marks.js'
import * as Reader from '../../test/browser/reader.js'
import * as Gestures from '../../test/recharts/gestures.js'
import { fromJson, mount, type Stage } from '../../test/typescript.js'

/** The largest distance between two marks, in pixels. */
const limit = 1

type Shown = { readonly stage: Stage; readonly view: mount.View }

/** Reads a chart. A recording holds points alone, and each curve passes through them. */
const read = (chart: object) => fromJson(JSON.stringify(chart).replaceAll('natural', 'monotone'))

const host: Gestures.Host<Shown> = {
  grip: '[role=slider]',
  mount(element, chart, onZoom) {
    let stage!: Stage
    // A chart on a page has the width of its element.
    element.style.width = `${chart.width}px`
    const file = read(chart)
    const find = (own: Stage) => {
      stage = own
      stage.zoomed = (visible) => onZoom(shown, visible as Zoomed)
    }
    const view = mount(element, { ...file, parts: [...file.parts!, find] })
    const shown = { stage, view }
    return shown
  },
  reset: 'button',
  root: '>div',
  track: 'div:has(>[role=slider])',
  update: ({ view }, next) => view.update(read(next)),
}

/** Reads a chart as the recordings describe it. */
function drawn({ stage: { active, scene } }: Shown, host: string): Marks.Drawn {
  const { sources, tracks, zoom } = scene
  const svg = document.querySelector(`${host}>div>svg`)!
  const paths = [...svg.querySelectorAll('path[fill="none"][stroke]')]
  const { items = [], title } = active!() ?? {}
  // Recharts writes each series on a line, as in "x : 103".
  const lines = items.map(({ name, text }) => `${name} : ${Number(text.replaceAll(',', ''))}`)
  const values = tracks['x']!.names
  return {
    domains: Object.entries(tracks).filter(([name]) => name > 'y' || name === 'y')
      .map(([, { hi, lo }]) => [lo, hi]),
    range: zoom?.axes[0]?.range ?? [0, values.size - 1],
    shapes: paths[0]
      ? paths.flatMap(Marks.pointsOf)
      : sources.flatMap(([, , entries]) => entries.map(({ box }) => [...box!])),
    tooltip: items[0] ? [title, ...lines].join('\n') : '',
  }
}

beforeEach(async () => {
  await page.viewport(960, 900)
})

// The other recordings have linked charts.
const names = ['BarChart__BrushBarChart', 'LineChart__HighlightAndZoomLineChart']
const title = 'each gesture of %s has the result that it has in Recharts'
test.for(names)(title, { timeout: 60_000 }, async (name) => {
  const { charts, run } = Gestures.show(name, host)
  for (const { view } of charts) Reader.onClose(view.destroy)
  for (const [index, { charts: wanted, gesture }] of Gestures.read(name).steps.entries()) {
    if (gesture) await run(gesture, wanted)
    for (const [i, state] of wanted.entries()) {
      const now = () => drawn(charts[i]!, `#chart-${i}`)
      const message = `step ${index}, chart ${i}, ${JSON.stringify(gesture)}`
      await expect.poll(() => now().range, { message }).toEqual(state.range)
      await expect.poll(() => now().domains, { message }).toEqual(state.domains)
      await expect.poll(() => now().tooltip, { message }).toBe(state.tooltip)
      await expect.poll(() => Marks.compare(now(), state, limit), { message }).toEqual([])
    }
  }
})

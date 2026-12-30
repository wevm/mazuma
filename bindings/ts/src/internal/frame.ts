/** @module Draws the frames of a moving chart. */
import type { Chart } from '../chart.js'
import type * as Core from './core.js'
import type * as Custom from './custom.js'
import type { Data } from './data.js'
import * as Page from './page.js'

/** The chart without its rows, and the rows as bytes. A chart that moves needs both many times. */
type Packed = {
  readonly chart: Chart | string
  readonly json: string
  readonly painters?: Custom.Painters | undefined
  readonly rows: Uint8Array
  readonly whole: Chart
}

const packs = new WeakMap<Page.Page, Packed>()

/** Loads what `draw` needs. */
export async function load(page: Page.Page): Promise<Page.Tools> {
  const { options } = page
  const chart = page.chart!
  const tools = await page.load()
  if (!options.module && !tools.isReady(chart)) await tools.loadFor(chart, options)
  await tools.prepare(chart)
  return tools
}

function pack(tools: Page.Tools, page: Page.Page): Packed {
  const chart = page.chart!
  const known = packs.get(page)
  if (known?.chart === chart) return known
  const whole = (typeof chart === 'string' ? JSON.parse(chart) : chart) as Chart
  const { json, painters } = tools.split(whole)
  // The core found the types of the axes already, and the search reads every row.
  const axes: Record<string, unknown> = { ...whole.axes }
  for (const { name, type } of page.client!.data().axes)
    axes[name] = { type, ...(axes[name] as object | undefined) }
  const { data: _, ...rest } = JSON.parse(json)
  const next = {
    chart,
    json: JSON.stringify({ ...rest, axes }),
    painters,
    rows: tools.pack({ chart: json, module: page.options.module }),
    whole,
  }
  packs.set(page, next)
  return next
}

/** Draws one frame. The picture changes, and the values follow with the next whole drawing. */
export function draw(tools: Page.Tools, page: Page.Page, view: Core.View): void {
  const { client, host, options } = page
  const { appearance, module, toText } = options
  const { json, painters, rows, whole } = pack(tools, page)
  const data = client!.data() as { -readonly [key in keyof Data]: Data[key] }
  const width = data.fluid ? data.size[0] : 0
  const drawing = { appearance, chart: json, module, rows, view, width }
  const output = tools.draw({ ...drawing, output: 'frame' })
  const end = output.lastIndexOf('</svg>') + 6
  let text = output.slice(0, end)
  let slots: readonly Custom.Slot[] = []
  if (painters) {
    slots = tools.read(whole, painters, tools.draw({ ...drawing, output: 'marks' }))
    text = tools.apply({ appearance, painters, slots, text, toText })
  }
  const template = document.createElement('template')
  template.innerHTML = text
  Page.find(host)!.children[1]!.replaceWith(template.content.firstElementChild!)
  Object.assign(data, JSON.parse(output.slice(end)))
  if (painters) options.onDraw?.(slots)
}

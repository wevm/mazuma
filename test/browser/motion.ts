/// <reference types="vite/client" />
// Charts whose data changes at random, and what their frames show.

import { type Chart, mount, type Theme } from '@wevm/sanguine'
import type { Random } from '../fuzz/random.js'
import theme from '../theme.json'

/** One row of a changing chart. `other` can be absent, and the line then has a gap. */
export type Row = {
  readonly name: string
  readonly other: number | null
  readonly value: number
}

const names = ['Ada', 'Ben', 'Cy', 'Dee', 'Eve', 'Fay', 'Gus', 'Hal', 'Ivy', 'Jo', 'Kit', 'Lou']

const start = Date.UTC(2026, 0, 1)
const toDay = (name: string) =>
  new Date(start + names.indexOf(name) * 2 * 864e5).toISOString().slice(0, 10)

const files = import.meta.glob<Chart>('../charts/*.json', { eager: true, import: 'default' })

/** The shared charts. They show each option of the format. */
export const shared: readonly (readonly [name: string, chart: Chart])[] = Object.entries(files)
  .filter(([, chart]) => Array.isArray(chart.marks))
  .map(([file, chart]) => {
    const name = file.replace(/^.*\/|\.json$/g, '')
    return [name, name === 'own-theme' ? { ...chart, theme: theme as unknown as Theme } : chart]
  })

/** Turns rows into a chart of each kind. Each kind moves in another way. */
export const kinds: Readonly<Record<string, (rows: readonly Row[]) => Chart>> = {
  areas: (data) => ({
    data,
    marks: [{ stack: true, type: 'area', x: 'name', y: ['value', 'other'] }],
  }),
  bars: (data) => ({ data, marks: [{ label: true, type: 'bar', x: 'name', y: 'value' }] }),
  circles: (data) => ({
    data: data.map((row, i) => ({ ...row, x: (i * 7) % 11 })),
    marks: [{ size: 'value', type: 'dot', x: 'x', y: 'value' }],
  }),
  flow: (data) => ({
    data: data.flatMap(({ name, value }) => [
      { source: name, target: value > 50 ? 'High' : 'Low', value: value + 1 },
      { source: value > 50 ? 'High' : 'Low', target: 'All', value: value + 1 },
    ]),
    marks: [{ type: 'flow' }],
  }),
  funnel: (data) => ({ data, marks: [{ names: 'name', type: 'funnel', value: 'value' }] }),
  gauge: (data) => ({
    data,
    marks: [{ end: 0, inner: 0.7, sort: true, start: 180, type: 'arc', value: 'value' }],
  }),
  groups: (data) => ({ data, marks: [{ type: 'bar', x: 'name', y: ['value', 'other'] }] }),
  heat: (data) => ({
    data: data.flatMap(({ name, other, value }) => [
      { count: value, hour: '9', name },
      { count: other ?? 0, hour: '10', name },
    ]),
    marks: [{ fill: 'count', type: 'cell', x: 'name', y: 'hour' }],
  }),
  level: (data) => ({ data, marks: [{ label: true, type: 'bar', x: 'value', y: 'name' }] }),
  line: (data) => ({
    data,
    marks: [{ label: 'end', points: true, type: 'line', x: 'name', y: ['value', 'other'] }],
  }),
  mixed: (data) => ({
    axes: { y2: {} },
    data,
    marks: [
      { fill: { color: '#8E8E93' }, type: 'bar', x: 'name', y: 'value' },
      { axis: 'y2', type: 'line', x: 'name', y: 'other' },
      { label: 'Goal', type: 'rule', y: 40 },
    ],
  }),
  pie: (data) => ({ data, marks: [{ label: true, type: 'arc', value: 'value' }] }),
  radar: (data) => ({
    coordinates: { type: 'polar' },
    data,
    marks: [{ type: 'area', x: 'name', y: 'value' }],
  }),
  rings: (data) => ({
    coordinates: { angle: 'y', type: 'polar' },
    data,
    marks: [{ background: true, type: 'bar', x: 'name', y: 'value' }],
  }),
  rose: (data) => ({
    coordinates: { type: 'polar' },
    data,
    marks: [{ stack: true, type: 'bar', x: 'name', y: ['value', 'other'] }],
  }),
  round: (data) => ({
    data,
    marks: [{ stack: true, type: 'bar', x: 'name', y: ['value', 'other'] }],
    radius: 6,
  }),
  shape: (data) => ({
    data,
    marks: [
      {
        shape: ({ height, width, x, y }) =>
          `<ellipse cx="${x + width / 2}" cy="${y + height / 2}" rx="4" ry="${height / 2}"/>`,
        type: 'bar',
        x: 'name',
        y: 'value',
      },
    ],
  }),
  step: (data) => ({
    data: data.map((row) => ({ ...row, day: toDay(row.name) })),
    marks: [{ curve: 'step', type: 'line', x: 'day', y: 'value' }],
  }),
  sunburst: (data) => ({ data: toTree(data), marks: [{ layout: 'sunburst', type: 'tree' }] }),
  time: (data) => ({
    data: data.map((row) => ({ ...row, day: toDay(row.name) })),
    marks: [{ type: 'area', x: 'day', y: 'value' }],
  }),
  treemap: (data) => ({ data: toTree(data), marks: [{ type: 'tree' }] }),
}

function toTree(rows: readonly Row[]) {
  const part = (isHigh: boolean) =>
    rows
      .filter(({ value }) => value > 50 === isHigh)
      .map(({ name, value }) => ({ name, value: value + 1 }))
  const parts = [
    { children: part(true), name: 'High' },
    { children: part(false), name: 'Low' },
  ]
  return { children: parts.filter(({ children }) => children[0]), name: 'All' }
}

const toRow = (random: Random, name: string): Row => ({
  name,
  other: random.below(5) ? random.below(90) + 5 : null,
  value: random.below(100),
})

/** Returns the first rows of a chart. */
export const begin = (random: Random): readonly Row[] =>
  names.slice(random.below(3), 4 + random.below(4)).map((name) => toRow(random, name))

/** Changes, adds, removes, or sorts rows, and often does more than one of these. */
export function change(random: Random, rows: readonly Row[]): readonly Row[] {
  let next = [...rows]
  const absent = names.filter((name) => !next.some((row) => row.name === name))
  if (random.below(2)) next = next.map((row) => toRow(random, row.name))
  if (random.below(2) && next.length > 3) next.splice(random.below(next.length), 1)
  if (random.below(2) && absent.length > 0)
    next.splice(random.below(next.length + 1), 0, toRow(random, random.pick(absent)))
  if (!random.below(4)) next.sort((a, b) => a.value - b.value)
  if (!random.below(3)) next.sort((a, b) => names.indexOf(a.name) - names.indexOf(b.name))
  return next
}

export const pictureIn = (host: Element) =>
  host.querySelector<SVGSVGElement>('.sanguine>svg:not(.sg-cursor)')!

/** Returns the marks outside of the card, and the attributes that are no numbers. */
export function faults(host: Element): readonly string[] {
  const svg = pictureIn(host)
  const card = svg.viewBox.baseVal
  const slack = 1
  return [...svg.querySelectorAll<SVGGraphicsElement>('*')].flatMap((element) => {
    if (element.closest('defs')) return []
    const text = (element.cloneNode() as Element).outerHTML
    if (/NaN|Infinity|undefined|\de-/.test(text)) return [text]
    if (!/^(circle|ellipse|path|rect)$/.test(element.tagName)) return []
    // A mark past the end of its axis has an area that cuts it, and a mark can fade on its way.
    if (element.closest('[clip-path],[opacity],clipPath')) return []
    // A line of a zoomed chart at rest has a picture of its own that cuts it.
    if (element.ownerSVGElement !== svg) return []
    const { height, width, x, y } = element.getBBox()
    const isInside =
      x >= -slack && x + width <= card.width + slack &&
      y >= -slack && y + height <= card.height + slack
    return isInside ? [] : [text]
  })
}

type Frame<value> = { readonly at: number; readonly value: value }

/**
 * Returns the values of a function after each frame, until it returns nothing. It runs all steps of
 * the page itself, because a step that comes later in a frame would change the picture again.
 */
export async function record<value>(
  read: () => value | undefined,
): Promise<readonly Frame<value>[]> {
  const { cancelAnimationFrame, requestAnimationFrame } = window
  const frames: Frame<value>[] = []
  const steps = new Map<number, FrameRequestCallback>()
  let count = 0
  window.requestAnimationFrame = (step) => {
    // The numbers of the browser are far smaller, and a step from before keeps its own.
    steps.set(1e9 + ++count, step)
    return 1e9 + count
  }
  window.cancelAnimationFrame = (id) => {
    if (!steps.delete(id)) cancelAnimationFrame.call(window, id)
  }
  const limit = 1_000
  try {
    while (frames.length < limit) {
      const at = await new Promise<number>((resolve) => requestAnimationFrame.call(window, resolve))
      for (const id of [...steps.keys()]) {
        // A step can cancel a later one of the same frame.
        const step = steps.get(id)
        steps.delete(id)
        step?.(at)
      }
      const value = read()
      if (value === undefined) break
      frames.push({ at, value })
    }
  } finally {
    Object.assign(window, { cancelAnimationFrame, requestAnimationFrame })
    for (const step of steps.values()) requestAnimationFrame.call(window, step)
  }
  return frames
}

/** Watches each frame until `stop`. */
export function watch(host: Element) {
  const found = new Set<string>()
  let count = 0
  let frame = requestAnimationFrame(function step() {
    count++
    for (const fault of faults(host)) found.add(fault)
    frame = requestAnimationFrame(step)
  })
  return {
    stop() {
      cancelAnimationFrame(frame)
      return { count, faults: [...found] }
    },
  }
}

/** Returns the names in the order of the palette. A chart keeps them while its data changes. */
function orderOf(host: Element): readonly string[] {
  const { hues, series = [] } = JSON.parse(host.querySelector('script')?.textContent ?? '{}')
  const names: string[] = []
  for (const [i, [name]] of (series as [string][]).entries()) names[hues?.[i] ?? i] = name
  // No name of a test has this form, so it stands for a place that is free.
  return Array.from(names, (name, i) => name ?? `free place ${i}`)
}

/** Returns the picture of a chart that never moved, at the width of an element. */
export async function draw(host: HTMLElement, own: Chart): Promise<string> {
  const chart = { ...own, color_order: orderOf(host) }
  const element = document.createElement('div')
  element.style.cssText = `position:absolute;visibility:hidden;width:${host.clientWidth}px`
  document.body.append(element)
  const still = mount(element, chart, { motion: false })
  await still.ready
  const picture = pictureIn(element).outerHTML
  still.destroy()
  element.remove()
  return picture
}

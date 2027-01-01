// Makes strange charts: a shared chart with random changes.

import * as fs from 'node:fs'
import * as path from 'node:path'
import { folder } from '../charts.js'
import { own } from '../themes.js'
import type { Random } from './random.js'

export type Json =
  | null
  | boolean
  | number
  | string
  | Json[]
  | { [key: string]: Json }

/** The text of a chart or of a table. */
export type Seed = { readonly name: string; readonly text: string }

/** Returns every shared chart and table. */
export function readSeeds(): readonly Seed[] {
  return fs
    .readdirSync(folder)
    .sort()
    .map((name) => ({
      name,
      text: fs.readFileSync(path.join(folder, name), 'utf8'),
    }))
}

// Values that often break programs.
export const strange: readonly Json[] = [
  null,
  true,
  false,
  0,
  -0,
  1,
  -1,
  0.1,
  1e-9,
  1e-300,
  1e15,
  1e100,
  1e308,
  -1e308,
  2 ** 53,
  63,
  64,
  65,
  255,
  256,
  257,
  4096,
  4097,
  '',
  ' ',
  '0',
  '-1',
  'x',
  'y',
  'y2',
  'auto',
  'data',
  '<script>',
  '"\'&<>]]>',
  '\u0000\u0008',
  '\uffff',
  '𝒳👩‍👩‍👧',
  '{',
  '}',
  '{value',
  '{value:',
  '{value:.99f}',
  '{}',
  '%',
  '%Y',
  '%Q',
  '$',
  ',.2f',
  '.0%',
  '#FFFFFF',
  '2026-02-30',
  '0000-01-01',
  '9999-12-31',
  '2026-01-01T00:00:00Z',
  'a'.repeat(3000),
  [],
  {},
  [[]],
  [null],
  [0, 0],
  [1, 0],
  [0, 1e308],
  { value: 'x' },
  { value: 5 },
  { color: '#12345G' },
  { series: 99 },
  { times: 0 },
  { add: 1e100 },
]

// Values that a chart can hold, by the kind of the value that they replace.
const likely = {
  boolean: [true, false],
  number: [
    0, 1, -1, 0.5, 2, 3, 7, 12, 40, 63, 90, -45, 100, 400, 1e-9, 1e6, 1e12,
    -1e12, 1.5e-7,
  ],
  string: [
    'area',
    'bar',
    'cell',
    'dot',
    'line',
    'rule',
    'text',
    'x',
    'y',
    'x2',
    'y2',
    'top',
    'right',
    'bottom',
    'left',
    'center',
    'inside_top',
    'inside_bottom_right',
    'linear',
    'log',
    'power',
    'time',
    'category',
    'percent',
    'sign',
    'wiggle',
    'zero',
    'monotone',
    'step',
    'natural',
    'basis',
    'wrap',
    'all',
    'even',
    'start_end',
    'max',
    'last',
    'total',
    '2026-12-30',
    '{value}',
    '{name}: {value:,.1f}',
    '{percent}',
    '.0%',
    '$',
    '%b %d',
    '日本語',
    '<b>&</b>',
    'arc',
    'flow',
    'funnel',
    'needle',
    'tree',
    'sunburst',
    'treemap',
    'outside',
    'inside_start',
    'end',
    'point',
    'justify',
    'start',
    'up',
    'name',
    'source',
    'target',
  ],
} as const

// Options that some charts leave out.
const extras: Readonly<Record<string, readonly Json[]>> = {
  axes: [
    { x: { reverse: true } },
    { y: { type: 'log' } },
    { y: { domain: [0, 1e-6] } },
  ],
  axis: [
    { rotate: -45 },
    { rotate: 90 },
    { labels: 'wrap' },
    { padding: 90 },
    { inside: true },
  ],
  chart: [
    { width: 40 },
    { width: 4096 },
    { height: 40 },
    { height: 4096 },
    { margin: 0 },
    { radius: 100 },
    { legend: 'left' },
    { legend: 'right' },
    { legend: 'top' },
    { summary: 'total' },
    { zoom: true },
    { zoom: { brush: true, range: [3, 1] } },
    { zoom: { axis: 'y', by: [] } },
    { zoom: { range: [1e300, -1e300], snap: true } },
    { zoom: { brush: true, range: [2, 2] } },
    {
      zoom: { axis: 'xy', range: { x: [0.5, null], y: [2, 2] }, refit: false },
    },
    { sync: 'a' },
    {
      zoom: {
        brush: true,
        range: ['2026-02-10', '2026-02-11'],
        reset: 'W'.repeat(900),
      },
    },
    { sync: { group: 'a', match: 'nearest', max_distance: 5 } },
    { sync: { group: '' } },
    { events: true },
    { legend: { focus: true, side: 'left' } },
    { legend: { side: 'top' } },
    { color_order: ['x', '', 'x', 'sales'] },
    { color_order: [] },
    { color_order: [5] },
    { events: true, tooltip: { axis: 'x', order: 'name' } },
    { tooltip: { axis: 'y2' } },
    {
      tooltip: {
        keys: false,
        place: [9, -1e300],
        target: 'mark',
        trigger: 'click',
      },
    },
    { tooltip: { order: 'value', place: [8, 8], target: 'plot' } },
    { margin: { left: 19, right: 3 } },
    { title: 'W'.repeat(200) },
    { subtitle: '' },
    { theme: own as Json },
    { theme: { name: 'plain' } },
    { colors: ['#112233'] },
    {
      theme: {
        bar: { edge: 40, opacity: 0, stack_gap: 400 },
        card: { edge: 9 },
      },
    },
    {
      theme: {
        fonts: { text: { families: ['A'], letter: 2 } },
        space: { padding: 90 },
      },
    },
    {
      theme: {
        text: { axis: { size: 200, line: 200 } },
        dot: { hollow: true, size: 400 },
      },
    },
    {
      theme: {
        line: { width: 400 },
        grid: { dash: [1, 0], width: 90 },
        rule: { dash: null },
      },
    },
  ],
  mark: [
    { label: true },
    { label: '{name} {value}' },
    { stack: true },
    { stack: false },
    { gap: 50 },
    { offset: 'percent' },
    { offset: 'wiggle' },
    { offset: 'center' },
    { connect: true },
    { points: true },
    { size: 300 },
    { min_length: 80 },
    { width: 0.01 },
    { background: true },
    { curve: 'basis' },
    { curve: { type: 'cardinal', tension: 1 } },
    { along: 'x' },
    { cap: 60 },
    { label: { position: 'inside_top', rotate: 45, background: true } },
    { dash: false },
    { align: 'start' },
    { align: 'end' },
    { label: { anchor: 'end', position: [-9, 4000] } },
    { label: { anchor: 'middle' } },
    { label: { position: [1], text: '{value}' } },
    { layer: 1 },
    { layer: -1e6 },
    { opacity: 0 },
    { fill_opacity: 0.5 },
    { stroke_width: 100 },
    { stroke: { color: '#123456', dark: '#ABCDEF' } },
    { dash: [0, 1] },
    { ends: 'round' },
    { fill: { pattern: 'waves' } },
    { fill: { pattern: { line: 1, path: 'M0 0L9 9', size: 2 } } },
    { fill: { gradient: { angle: 45, stops: [[0], [1, 'background', 0]] } } },
    {
      fill: {
        gradient: {
          space: 'data',
          stops: [[-1e300, '#FF0000'], [0, null, 0.5], [9]],
        },
      },
    },
    {
      fill: {
        color: '#FF0000',
        gradient: { space: 'plot', stops: [[0.5], [0.5]] },
      },
    },
  ],
}

// Options for the marks that have no axes, and for a circle.
const roundExtras: Readonly<Record<string, readonly Json[]>> = {
  chart: [
    { coordinates: { type: 'polar' } },
    { coordinates: { angle: 'y', type: 'polar' } },
    { coordinates: { end: 0, inner: 0.9, start: 180, type: 'polar' } },
    { coordinates: null },
    {
      coordinates: {
        center: [0, 2],
        label_angle: 400,
        outer: 5,
        type: 'polar',
      },
    },
    { summary: 'total' },
    { legend: 'right' },
    { legend: false },
    { height: 60 },
    { width: 90 },
    { data: { children: [], name: '' } },
    { data: { links: [], nodes: [] } },
    { data: [] },
  ],
  mark: [
    { inner: 0.99 },
    { outer: 'value' },
    { outer: 1e-9 },
    { start: 1e6 },
    { end: 90, start: 90 },
    { center: [-3, 9] },
    { center: [0.5, 1] },
    { gap: 0 },
    { gap: 200 },
    { radius: 500 },
    { sort: true },
    { sort: false },
    { weight: 'value' },
    { label: 'W'.repeat(900) },
    {
      label: { offset: -400, position: 'inside_end', text: '{percent} {name}' },
    },
    { label: { dx: 1e6, position: 'outside', text: '{value}' } },
    { label: true },
    { label: false },
    { label: { anchor: 'end', position: [12, 12], text: '{name}' } },
    { end: 'point' },
    { direction: 'up' },
    { width: 0.001 },
    { layout: 'sunburst' },
    { layout: 'treemap' },
    { depth: 1 },
    { drill: true },
    { root: [0] },
    { root: [0, 0, 9] },
    { padding: 90 },
    { header: false },
    { aspect: 1e-3 },
    { aspect: 100 },
    { align: 'start' },
    { curve: 0 },
    { curve: 1 },
    { node_gap: 400 },
    { node_width: 400 },
    { fill: 'name' },
    { domain: [0, 0], value: 5 },
    { layer: -1 },
    { names: 'value' },
    { value: 'name' },
  ],
}

const roundKinds: readonly Json[] = ['arc', 'flow', 'funnel', 'needle', 'tree']

/** Returns whether a chart has a mark without axes, or a circle. */
function isRound(chart: { readonly [key: string]: Json }): boolean {
  if (chart['coordinates']) return true
  const marks = Array.isArray(chart['marks']) ? chart['marks'] : []
  return marks.some((mark) =>
    roundKinds.includes(
      (mark as { type?: Json | undefined } | null)?.type ?? null,
    ),
  )
}

/** Adds an option to the chart, to one of its marks, or to one of its axes. */
function extend(random: Random, chart: Json): void {
  if (chart === null || typeof chart !== 'object' || Array.isArray(chart))
    return
  const place = random.pick(['axes', 'axis', 'chart', 'mark', 'mark'])
  const parts = chart[place === 'mark' ? 'marks' : 'axes'] ?? {}
  const targets =
    place === 'mark' || place === 'axis' ? Object.values(parts) : [chart]
  if (targets.length === 0) return
  const target = random.pick(targets)
  if (target === null || typeof target !== 'object') return
  const own =
    isRound(chart) && random.below(4) > 0 ? roundExtras[place] : undefined
  Object.assign(
    target,
    structuredClone(random.pick(own ?? extras[place] ?? [])),
  )
}

/** Returns every list and object inside a value. */
export function containers(value: Json) {
  const found: (Json[] | { [key: string]: Json })[] = []
  const queue: Json[] = [value]
  for (let index = 0; index < queue.length; index++) {
    const item = queue[index]
    if (item === undefined || item === null || typeof item !== 'object')
      continue
    found.push(item)
    queue.push(...Object.values(item))
  }
  return found
}

/**
 * Changes one place of a value. `donor` is another chart that lends its parts.
 */
export function mutate(random: Random, chart: Json, donor: Json): void {
  // Rows hold most of the places, so half of the changes go to the options
  // instead.
  const all = containers(chart)
  const options = all.filter(
    (item) => !Array.isArray(item) && !isRow(chart, item),
  )
  const target = random.pick(
    random.below(2) === 0 && options.length > 0 ? options : all,
  )
  const keys = Object.keys(target)
  const values = target as { [key: string]: Json }
  const key = keys.length > 0 ? random.pick(keys) : 'type'
  const lent = random.pick(containers(donor)) as { [key: string]: Json }
  const now = values[key]
  if (
    typeof now === 'number' ||
    typeof now === 'string' ||
    typeof now === 'boolean'
  )
    if (random.below(3) > 0) {
      values[key] = random.pick<Json>(likely[typeof now as keyof typeof likely])
      return
    }
  switch (random.below(7)) {
    case 0:
      if (Array.isArray(target))
        target.splice(random.below(target.length + 1), 1)
      else delete values[key]
      return
    case 1:
    case 2:
      values[key] = structuredClone(random.pick(strange))
      return
    case 3: {
      const other = Object.keys(lent)
      if (other.length === 0) return
      const name = random.pick(other)
      if (Array.isArray(target))
        target.push(structuredClone(lent[name] ?? null))
      else
        values[Array.isArray(lent) ? key : name] = structuredClone(
          lent[name] ?? null,
        )
      return
    }
    case 4: {
      const other = random.pick(all) as { [key: string]: Json }
      const names = Object.keys(other)
      if (names.length > 0)
        values[key] = structuredClone(other[random.pick(names)] ?? null)
      return
    }
    case 5:
      if (!Array.isArray(target) || target.length === 0) return
      for (let count = random.below(40); count > 0; count -= 1)
        target.push(structuredClone(random.pick(target)))
      return
    default:
      if (typeof values[key] === 'number') {
        const next = values[key] * random.pick([-1, 0, 1e-12, 0.5, 2, 1e12])
        // The core keeps 15 digits of a number. The tables that read and write
        // 17 digits would add 28 kB to the library for pictures.
        values[key] = Number(next.toPrecision(15))
      }
      else values[key] = structuredClone(random.pick(strange))
  }
}

function isRow(chart: Json, item: Json): boolean {
  const data = (chart as { [key: string]: Json } | null)?.['data']
  return Array.isArray(data) && data.includes(item)
}

/** Changes single characters. The text usually stops being JSON or a table. */
export function scramble(random: Random, text: string): string {
  const parts = [
    '"',
    ',',
    '\n',
    '\r',
    '{',
    ']',
    '\\',
    '\u0000',
    '\ufeff',
    '-',
    'e',
    '9'.repeat(400),
    'é',
  ]
  let result = text
  for (let count = 1 + random.below(4); count > 0; count -= 1) {
    const at = random.below(result.length + 1)
    const length = random.below(random.below(8) === 0 ? 200 : 3)
    const part = random.below(3) > 0 ? random.pick(parts) : ''
    result = result.slice(0, at) + part + result.slice(at + length)
  }
  return result
}

/** Changes one chart. The text is sometimes no longer JSON. */
export function make(
  random: Random,
  seed: Seed,
  seeds: readonly Seed[],
): string {
  if (random.below(10) === 0) return scramble(random, seed.text)
  const chart: Json = JSON.parse(seed.text)
  const charts = seeds.filter((other) => other.name.endsWith('.json'))
  const donor: Json = JSON.parse(random.pick(charts).text)
  for (let count = random.below(3); count > 0; count -= 1) extend(random, chart)
  for (let count = random.below(4); count > 0; count -= 1)
    mutate(random, chart, donor)
  return JSON.stringify(chart)
}

// Feeds broken and strange charts to the built command line.
//
// Each run starts from a chart that the image tests draw, and changes it at random. The command
// must then draw a well-formed SVG, or fail with a message. It must never crash, hang, or write a
// number that no reader can place.
//
// Run `bun tests/fuzz/fuzz.ts`. Options: `--runs 100000` for a longer search, `--seed 7` for
// another one. A failure lands in `dist/fuzz`. Move its smallest form to `tests/fuzz/cases`, and
// every later run replays it.

import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'

const root = path.join(import.meta.dir, '../..')
const binary = path.join(root, 'dist/sanguine')
const output = path.join(root, 'dist/fuzz')
// A chart of a normal size takes a few milliseconds.
const timeout = 5_000

type Json = null | boolean | number | string | Json[] | { [key: string]: Json }
type Input = { readonly args: readonly string[]; readonly text: string }

/** A small generator with a seed. The same seed gives the same charts on every machine. */
class Random {
  #state: number
  constructor(seed: number) {
    this.#state = seed >>> 0
  }
  /** Returns a number from 0 up to 1. This is mulberry32. */
  next(): number {
    this.#state = (this.#state + 0x6d2b79f5) >>> 0
    let value = this.#state
    value = Math.imul(value ^ (value >>> 15), value | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
  below(count: number): number {
    return Math.floor(this.next() * count)
  }
  pick<T>(items: readonly T[]): T {
    const item = items[this.below(items.length)]
    if (item === undefined) throw new Error('The list is empty.')
    return item
  }
}

// Values that often break programs.
const strange: readonly Json[] = [
  null, true, false, 0, -0, 1, -1, 0.1, 1e-9, 1e-300, 1e15, 1e100, 1e308, -1e308, 2 ** 53, 63, 64,
  65, 255, 256, 257, 4096, 4097, '', ' ', '0', '-1', 'x', 'y', 'y2', 'auto', 'data', '<script>',
  '"\'&<>]]>', '\u0000\u0008', '\uffff', '𝒳👩‍👩‍👧', '{', '}', '{value', '{value:', '{value:.99f}',
  '{}', '%', '%Y', '%Q', '$', ',.2f', '.0%', '#FFFFFF', '2026-02-30', '0000-01-01', '9999-12-31',
  '2026-01-01T00:00:00Z', 'a'.repeat(3000), [], {}, [[]], [null], [0, 0], [1, 0], [0, 1e308],
  { value: 'x' }, { value: 5 }, { color: '#12345G' }, { series: 99 }, { times: 0 }, { add: 1e100 },
]

// Values that a chart can hold, by the kind of the value that they replace.
const likely = {
  boolean: [true, false],
  number: [0, 1, -1, 0.5, 2, 3, 7, 12, 40, 63, 90, -45, 100, 400, 1e-9, 1e6, 1e12, -1e12, 1.5e-7],
  string: [
    'area', 'bar', 'cell', 'dot', 'line', 'rule', 'text', 'x', 'y', 'x2', 'y2', 'top', 'right',
    'bottom', 'left', 'center', 'inside_top', 'inside_bottom_right', 'linear', 'log', 'power',
    'time', 'category', 'percent', 'sign', 'wiggle', 'zero', 'monotone', 'step', 'natural',
    'basis', 'wrap', 'all', 'even', 'start_end', 'max', 'last', 'total', '2026-12-30', '{value}',
    '{name}: {value:,.1f}', '{percent}', '.0%', '$', '%b %d', '日本語', '<b>&</b>',
  ],
} as const

// Options that some charts leave out.
const extras: Readonly<Record<string, readonly Json[]>> = {
  axes: [{ x: { reverse: true } }, { y: { type: 'log' } }, { y: { domain: [0, 1e-6] } }],
  axis: [{ rotate: -45 }, { rotate: 90 }, { labels: 'wrap' }, { padding: 90 }, { inside: true }],
  chart: [
    { width: 40 }, { width: 4096 }, { height: 40 }, { height: 4096 }, { margin: 0 },
    { radius: 100 },
    { legend: 'left' }, { legend: 'right' }, { legend: 'top' }, { summary: 'total' },
    { margin: { left: 19, right: 3 } }, { title: 'W'.repeat(200) }, { subtitle: '' },
  ],
  mark: [
    { label: true }, { label: '{name} {value}' }, { stack: true }, { stack: false }, { gap: 50 },
    { offset: 'percent' }, { offset: 'wiggle' }, { offset: 'center' }, { connect: true },
    { points: true }, { size: 300 }, { min_length: 80 }, { width: 0.01 }, { background: true },
    { curve: 'basis' }, { curve: { type: 'cardinal', tension: 1 } }, { along: 'x' }, { cap: 60 },
    { label: { position: 'inside_top', rotate: 45, background: true } }, { dash: false },
  ],
}

/** Adds an option to the chart, to one of its marks, or to one of its axes. */
function extend(random: Random, chart: Json): void {
  if (chart === null || typeof chart !== 'object' || Array.isArray(chart)) return
  const place = random.pick(['axes', 'axis', 'chart', 'mark', 'mark'])
  const parts = chart[place === 'mark' ? 'marks' : 'axes'] ?? {}
  const targets = place === 'mark' || place === 'axis' ? Object.values(parts) : [chart]
  if (targets.length === 0) return
  const target = random.pick(targets)
  if (target === null || typeof target !== 'object') return
  Object.assign(target, structuredClone(random.pick(extras[place] ?? [])))
}

/** Returns every list and object inside a value. */
function containers(value: Json) {
  const found: (Json[] | { [key: string]: Json })[] = []
  const queue: Json[] = [value]
  for (let index = 0; index < queue.length; index++) {
    const item = queue[index]
    if (item === undefined || item === null || typeof item !== 'object') continue
    found.push(item)
    queue.push(...Object.values(item))
  }
  return found
}

/** Changes one place of a value. `donor` is another chart that lends its parts. */
function mutate(random: Random, chart: Json, donor: Json): void {
  // Rows hold most of the places, so half of the changes go to the options instead.
  const all = containers(chart)
  const options = all.filter((item) => !Array.isArray(item) && !isRow(chart, item))
  const target = random.pick(random.below(2) === 0 && options.length > 0 ? options : all)
  const keys = Object.keys(target)
  const values = target as { [key: string]: Json }
  const key = keys.length > 0 ? random.pick(keys) : 'type'
  const lent = random.pick(containers(donor)) as { [key: string]: Json }
  const now = values[key]
  if (typeof now === 'number' || typeof now === 'string' || typeof now === 'boolean')
    if (random.below(3) > 0) {
      values[key] = random.pick<Json>(likely[typeof now as keyof typeof likely])
      return
    }
  switch (random.below(7)) {
    case 0:
      if (Array.isArray(target)) target.splice(random.below(target.length + 1), 1)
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
      if (Array.isArray(target)) target.push(structuredClone(lent[name] ?? null))
      else values[Array.isArray(lent) ? key : name] = structuredClone(lent[name] ?? null)
      return
    }
    case 4: {
      const other = random.pick(all) as { [key: string]: Json }
      const names = Object.keys(other)
      if (names.length > 0) values[key] = structuredClone(other[random.pick(names)] ?? null)
      return
    }
    case 5:
      if (!Array.isArray(target) || target.length === 0) return
      for (let count = random.below(40); count > 0; count -= 1)
        target.push(structuredClone(random.pick(target)))
      return
    default:
      if (typeof values[key] === 'number') values[key] *= random.pick([-1, 0, 1e-12, 0.5, 2, 1e12])
      else values[key] = structuredClone(random.pick(strange))
  }
}

function isRow(chart: Json, item: Json): boolean {
  const data = (chart as { [key: string]: Json } | null)?.['data']
  return Array.isArray(data) && data.includes(item)
}

/** Changes single characters. The text usually stops being JSON or a table. */
function scramble(random: Random, text: string): string {
  const parts = [
    '"', ',', '\n', '\r', '{', ']', '\\', '\u0000', '\ufeff', '-', 'e', '9'.repeat(400), 'é',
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

const flags: readonly string[] = [
  '--area', '--bar', '--dot', '--fill', '--label', '--line', '--number', '--percent', '--radius',
  '--stack', '--subtitle', '--summary', '--title', '--width', '--height', '--x', '--y',
]

function makeInput(random: Random, seeds: readonly { name: string; text: string }[]): Input {
  const seed = random.pick(seeds)
  if (seed.name.endsWith('.csv')) {
    const args: string[] = []
    for (let count = random.below(4); count > 0; count -= 1) {
      args.push(random.pick(flags))
      const names = seed.text.split('\n')[0]?.split(',') ?? []
      const value = random.below(2) === 0 ? random.pick(names) : String(random.pick(strange))
      // The operating system allows no zero byte in an argument.
      if (random.below(4) > 0) args.push(value.replaceAll('\u0000', ''))
    }
    return { args, text: random.below(3) === 0 ? seed.text : scramble(random, seed.text) }
  }
  if (random.below(10) === 0) return { args: [], text: scramble(random, seed.text) }
  const chart: Json = JSON.parse(seed.text)
  const charts = seeds.filter((other) => other.name.endsWith('.json'))
  const donor: Json = JSON.parse(random.pick(charts).text)
  for (let count = random.below(3); count > 0; count -= 1) extend(random, chart)
  for (let count = random.below(4); count > 0; count -= 1) mutate(random, chart, donor)
  return { args: [], text: JSON.stringify(chart) }
}

let drawn = 0
/** Returns what is wrong with the answer, or null. */
async function check(input: Input): Promise<string | null> {
  const process = Bun.spawn([binary, 'draw', '-', ...input.args], {
    killSignal: 'SIGKILL',
    stderr: 'pipe',
    stdin: Buffer.from(input.text),
    stdout: 'pipe',
    timeout,
  })
  const [out, error] = await Promise.all([
    new Response(process.stdout).text(),
    new Response(process.stderr).text(),
    process.exited,
  ])
  if (process.signalCode === 'SIGKILL') return `no answer within ${timeout} ms`
  if (process.signalCode) return `crashed with ${process.signalCode}: ${error.trim().slice(0, 300)}`
  if (process.exitCode === 1) return /message: ./.test(out) ? null : 'failed without a message'
  if (process.exitCode !== 0)
    return `left with code ${process.exitCode}: ${error.trim().slice(0, 300)}`
  drawn += 1
  return checkSvg(out)
}

/** Checks the form of an SVG: balanced elements, known names, and finite numbers. */
function checkSvg(svg: string): string | null {
  if (!svg.startsWith('<svg') || !svg.endsWith('</svg>\n')) return 'the answer is not one SVG'
  const known = ['circle', 'line', 'path', 'rect', 'style', 'svg', 'text', 'title']
  const open: string[] = []
  let end = 0
  for (const found of svg.matchAll(/<(\/?)([a-z]*)((?: [a-zA-Z0-9:-]+="[^"<]*")*)(\/?)>/g)) {
    const [whole, close, name = '', attributes = '', empty] = found
    const text = svg.slice(end, found.index)
    if (/[<>]|&(?!(amp|lt|gt|quot);)/.test(text)) return `bad text: ${text.slice(0, 80)}`
    end = found.index + whole.length
    if (!known.includes(name)) return `unknown element ${name}`
    // A color such as #0383E5 looks like an exponent.
    const numbers = attributes.replace(/ (class|fill|font-family|stroke)="[^"]*"/g, '')
    if (/nan|inf|undefined|\de\+?\d{2}/i.test(numbers)) return `bad number: ${whole.slice(0, 160)}`
    // A renderer keeps coordinates in single precision, and loses pixels past about a million.
    const largest = Math.max(0, ...(numbers.match(/\d+/g) ?? []).map(Number))
    if (largest > 1_000_000) return `far away: ${whole.slice(0, 160)}`
    if (close && open.pop() !== name) return `${name} closes another element`
    if (!close && !empty) open.push(name)
  }
  if (svg.slice(end).trim() !== '' || open.length > 0) return 'an element stays open'
  // XML 1.0 forbids control characters.
  // biome-ignore lint/suspicious/noControlCharactersInRegex: The check looks for them.
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/.test(svg)) return 'a control character'
  return null
}

/** Removes parts of a failing chart for as long as it still fails. */
async function shrink(input: Input): Promise<Input> {
  let smallest = input
  let chart: Json
  try {
    chart = JSON.parse(input.text)
  } catch {
    return input
  }
  for (let hasChanged = true; hasChanged; ) {
    hasChanged = false
    const count = containers(chart).length
    for (let i = count - 1; i >= 0; i -= 1)
      for (const key of Object.keys(containers(chart)[i] ?? {}).reverse()) {
        const trial = structuredClone(chart)
        const target = containers(trial)[i] as { [key: string]: Json }
        if (Array.isArray(target)) target.splice(Number(key), 1)
        else delete target[key]
        const next = { args: input.args, text: JSON.stringify(trial) }
        if ((await check(next)) === null) continue
        chart = trial
        smallest = next
        hasChanged = true
      }
  }
  return smallest
}

function option(name: string, preset: number): number {
  const at = process.argv.indexOf(name)
  return at < 0 ? preset : Number(process.argv[at + 1])
}

const runs = option('--runs', 5_000)
const seed = option('--seed', 1)
const folder = path.join(root, 'tests/images/charts')
const seeds = fs
  .readdirSync(folder)
  .sort()
  .map((name) => ({ name, text: fs.readFileSync(path.join(folder, name), 'utf8') }))

let failures = 0
async function report(name: string, input: Input, problem: string): Promise<void> {
  failures += 1
  const smallest = await shrink(input)
  fs.mkdirSync(output, { recursive: true })
  fs.writeFileSync(path.join(output, `${name}.json`), `${JSON.stringify(smallest)}\n`)
  console.error(`FAIL ${name}: ${problem}\n  ${JSON.stringify(smallest).slice(0, 600)}`)
}

const cases = path.join(import.meta.dir, 'cases')
for (const name of fs.existsSync(cases) ? fs.readdirSync(cases).sort() : []) {
  const input: Input = JSON.parse(fs.readFileSync(path.join(cases, name), 'utf8'))
  const problem = await check(input)
  if (problem) await report(path.basename(name, '.json'), input, problem)
}

let next = 0
async function work(): Promise<void> {
  while (next < runs && failures < 10) {
    const index = next
    next += 1
    const input = makeInput(new Random(seed * 1_000_003 + index), seeds)
    const problem = await check(input)
    if (problem) await report(`seed-${seed}-run-${index}`, input, problem)
  }
}
await Promise.all(Array.from({ length: os.availableParallelism() }, work))

console.log(`${next} inputs, ${drawn} charts drawn, ${failures} failures.`)
process.exit(failures > 0 ? 1 : 0)

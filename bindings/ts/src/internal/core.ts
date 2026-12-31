/** @module Calls the WebAssembly core. It converts values and maps errors, and decides nothing. */
import type { Chart } from '../chart.js'
import * as Errors from '../errors.js'
import * as Abi from './abi.js'
import * as Library from './library.js'
import { files } from './theme_files.js'

export type { Source } from './library.js'

const plane = /* @__PURE__ */ Library.create(() => new URL('./sanguine.wasm', import.meta.url))
const round = /* @__PURE__ */ Library.create(
  () => new URL('./round.wasm', import.meta.url),
  "load({ kind: 'round' })",
)

/** Returns the library that draws a chart. A page loads the second one for a round chart only. */
function pick(chart: Chart | string): Library.Library {
  // Most charts have none of these words, and their data can be long.
  const words = /"(coordinates|arc|flow|funnel|needle|tree)"/
  if (typeof chart === 'string' && !words.test(chart)) return plane
  try {
    const value = typeof chart === 'string' ? (JSON.parse(chart) as Chart) : chart
    const isRound = value.marks.some(({ type }) => words.test(JSON.stringify(type)))
    return value.coordinates || isRound ? round : plane
  } catch {
    // The core refuses a chart of another form, with the reason.
    return plane
  }
}

/** Returns whether a call to `draw` needs no `load` first. */
export function isReady(chart: Chart | string): boolean {
  return pick(chart).isReady()
}

export declare namespace load {
  type Options = Library.Source & {
    /** The charts that need the core: with straight axes, or without them. @default 'plane' */
    readonly kind?: 'plane' | 'round' | undefined
  }
}

/** Loads the core once for the process. A failed load does not stop a later one. */
export function load(options: load.Options = {}): Promise<void> {
  return (options.kind === 'round' ? round : plane).load(options)
}

/** Loads the library of a chart. */
export function loadFor(chart: Chart | string, source: Library.Source): Promise<void> {
  return pick(chart).load(source)
}

export declare namespace draw {
  type Options = {
    readonly appearance?: keyof typeof Abi.appearance | undefined
    /** The chart as JSON. */
    readonly chart: string
    readonly module?: WebAssembly.Module | undefined
    readonly output: keyof typeof Abi.output
    /** The rows as bytes, from `pack`. The chart then has no `data`. Slices are bytes too. */
    readonly rows?: Uint8Array | undefined
    /** The ranges that a reader chose. */
    readonly view?: View | undefined
    /** The width of the container in pixels. */
    readonly width?: number | undefined
  }
  type ErrorType = Errors.ChartError | Library.call.ErrorType
}

/** What a reader sees of a chart. */
export type View = {
  /** The ends of other axes on their way: the place of the axis, and two values. */
  readonly shown?: readonly (readonly [at: number, low: number, high: number])[] | undefined
  /** The ends of a range. NaN is an open end. */
  readonly x?: readonly [number, number] | undefined
  readonly y?: readonly [number, number] | undefined
}

/** The theme files of this process, by name. A file never changes, so one copy serves each call. */
const themes = new Map<string, string>()

/** Turns a chart into one text. It waits for no file, and a host without a disk then needs one. */
export function draw(options: draw.Options): string {
  const first = call(options)
  if (first.status !== Abi.status.theme) return first.text
  const name = first.text
  const file = themes.get(name) ?? Library.readText(`../themes/${name}.json`)
  if (!file) {
    const advice = `Import it from \`@wevm/sanguine/themes\`, and pass it as \`theme\`.`
    throw new Errors.LoadError(`The theme ${name} is not ready. ${advice}`)
  }
  themes.set(name, file)
  return call(options, file).text
}

/** Returns the rows of a chart as bytes. The core reads them faster than JSON. */
export function pack(options: Omit<draw.Options, 'output'>): Uint8Array {
  return call({ ...options, output: 'rows' }).bytes.slice()
}

/** Loads the theme that a chart names. The core refuses a name that it does not know. */
export async function prepare(chart: Chart | string): Promise<void> {
  // Most charts have no theme, and their data can be long.
  if (typeof chart === 'string' && !chart.includes('"theme":"')) return
  const { theme } = (typeof chart === 'string' ? JSON.parse(chart) : chart) as Chart
  if (typeof theme !== 'string' || themes.has(theme)) return
  const file = await files[theme]?.()
  if (file) themes.set(theme, JSON.stringify(file))
}

/** Joins the chart, the view, and the rows. `src/page/request.blood` describes the form. */
function join({ chart, rows = new Uint8Array(), view }: draw.Options): Uint8Array {
  const text = new TextEncoder().encode(chart)
  if (!view) return text
  const { shown = [], x = [], y = [] } = view
  const head = new DataView(new ArrayBuffer(33 + shown.length * 17))
  for (const [i, end] of [x[0], x[1], y[0], y[1]].entries())
    head.setFloat64(i * 8, end ?? Number.NaN, true)
  head.setUint8(32, shown.length)
  shown.forEach(([at, low, high], i) => {
    head.setUint8(33 + i * 17, at)
    head.setFloat64(34 + i * 17, low, true)
    head.setFloat64(42 + i * 17, high, true)
  })
  const input = new Uint8Array(text.length + 1 + head.byteLength + rows.length)
  input.set(text)
  input.set(new Uint8Array(head.buffer), text.length + 1)
  input.set(rows, text.length + 1 + head.byteLength)
  return input
}

function call(options: draw.Options, theme = '') {
  const { appearance = 'auto', chart, module, output, width = 0 } = options
  const encoder = new TextEncoder()
  const isSlices = output === 'slices'
  const { bytes, status } = (isSlices ? round : pick(chart)).call({
    args: [
      isSlices ? options.rows! : join(options),
      encoder.encode(theme),
      Abi.output[output],
      Abi.appearance[appearance],
      width,
    ],
    module,
    name: 'sanguine_draw',
  })
  const isBytes = output === 'rows' && !status
  const text = isBytes ? '' : new TextDecoder().decode(bytes)
  if (status === Abi.status.invalid) throw new Errors.ChartError(JSON.parse(text))
  return { bytes, status, text }
}

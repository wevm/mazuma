/** @module Calls the WebAssembly core. It converts values and maps errors, and decides nothing. */
import type { Chart } from '../chart.js'
import * as Errors from '../errors.js'
import * as Abi from './abi.js'
import * as Library from './library.js'

export type { Source } from './library.js'

const plane = /* @__PURE__ */ Library.create(() => new URL('./sanguine.wasm', import.meta.url))
/** The core for common charts. It draws the bytes of the whole core, or it leaves the chart. */
const small = /* @__PURE__ */ Library.create(() => new URL('./small.wasm', import.meta.url))
const round = /* @__PURE__ */ Library.create(
  () => new URL('./round.wasm', import.meta.url),
  "load({ kind: 'round' })",
)

/** Returns whether a chart asks for something that only the whole core draws. */
function isRare(chart: Chart | string): boolean {
  // The rows of an object are long, and they decide nothing here.
  const text =
    typeof chart === 'string'
      ? chart
      : JSON.stringify(chart, (key, value) => (key === 'data' ? undefined : value))
  // A label with a value in its text has a brace.
  return new RegExp(`"(${Abi.rare.words.join('|')})"|"label":"[^"]*\\{`).test(text)
}

/** Returns the library that draws a chart. A page loads each one only for a chart that needs it. */
function pick(chart: Chart | string): Library.Library {
  // Only a download has a cost, and the whole core draws every chart.
  const straight = () => (plane.isReady() || plane.isLocal() || isRare(chart) ? plane : small)
  // Most charts have none of these words, and their data can be long.
  const words = /"(coordinates|arc|flow|funnel|needle|tree)"/
  if (typeof chart === 'string' && !words.test(chart)) return straight()
  try {
    const value = typeof chart === 'string' ? (JSON.parse(chart) as Chart) : chart
    const isRound = value.marks.some(({ type }) => words.test(JSON.stringify(type)))
    return value.coordinates || isRound ? round : straight()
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

/** Loads the library of a chart. An address leads to the whole core. */
export function loadFor(chart: Chart | string, source: Library.Source): Promise<void> {
  const library = pick(chart)
  return (source.url && library === small ? plane : library).load(source)
}

/** A chart that the small core left. The whole core draws it, or it states the mistake. */
class LeftError extends Errors.LoadError {}

/**
 * Loads the whole core after the small one left a chart. It returns false for any other error, and
 * that error stays one.
 */
export async function recover(error: unknown, source: Library.Source): Promise<boolean> {
  if (!(error instanceof LeftError)) return false
  await plane.load(source)
  return true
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

/** Turns a chart into one text. */
export function draw(options: draw.Options): string {
  return call(options).text
}

/** Returns the rows of a chart as bytes. The core reads them faster than JSON. */
export function pack(options: Omit<draw.Options, 'output'>): Uint8Array {
  return call({ ...options, output: 'rows' }).bytes.slice()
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

/** Calls a library. The small core stops at each chart that it leaves. */
function run(library: Library.Library, options: Library.call.Options): Library.call.Result {
  try {
    return library.call(options)
  } catch (cause) {
    if (library === small && cause instanceof Errors.CrashError)
      throw new LeftError('The chart needs the whole core. Wait for `load()` first.', { cause })
    throw cause
  }
}

function call(options: draw.Options) {
  const { appearance = 'auto', chart, module, output, width = 0 } = options
  const isSlices = output === 'slices'
  const picked = isSlices ? round : pick(chart)
  // A host that brings its own module brings a whole one.
  const library = module && picked === small ? plane : picked
  const { bytes, status } = run(library, {
    args: [
      isSlices ? options.rows! : join(options),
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
  return { bytes, text }
}

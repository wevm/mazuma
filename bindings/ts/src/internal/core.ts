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
    /** The width of the container in pixels. */
    readonly width?: number | undefined
  }
  type ErrorType = Errors.ChartError | Library.call.ErrorType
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

/** Loads the theme that a chart names. The core refuses a name that it does not know. */
export async function prepare(chart: Chart | string): Promise<void> {
  // Most charts have no theme, and their data can be long.
  if (typeof chart === 'string' && !chart.includes('"theme":"')) return
  const { theme } = (typeof chart === 'string' ? JSON.parse(chart) : chart) as Chart
  if (typeof theme !== 'string' || themes.has(theme)) return
  const file = await files[theme]?.()
  if (file) themes.set(theme, JSON.stringify(file))
}

function call(options: draw.Options, theme = '') {
  const { appearance = 'auto', chart, module, output, width = 0 } = options
  const encoder = new TextEncoder()
  const { bytes, status } = pick(chart).call({
    args: [
      encoder.encode(chart),
      encoder.encode(theme),
      Abi.output[output],
      Abi.appearance[appearance],
      width,
    ],
    module,
    name: 'sanguine_draw',
  })
  const text = new TextDecoder().decode(bytes)
  if (status === Abi.status.invalid) throw new Errors.ChartError(JSON.parse(text))
  return { status, text }
}

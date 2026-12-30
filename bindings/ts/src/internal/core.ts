/** @module Calls the WebAssembly core. It converts values and maps errors, and decides nothing. */
import * as Errors from '../errors.js'
import * as Abi from './abi.js'
import * as Library from './library.js'
import { files } from './theme_files.js'

export type { Source } from './library.js'

const library = /* @__PURE__ */ Library.create(() => new URL('./sanguine.wasm', import.meta.url))

/** Returns whether a call to `draw` needs no `load` first. */
export function isReady(): boolean {
  return library.isReady()
}

/** Loads the core once for the process. A failed load does not stop a later one. */
export function load(source: Library.Source = {}): Promise<void> {
  return library.load(source)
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

/** Turns a chart into one text, and first loads the theme that it names. */
export async function drawSoon(options: draw.Options): Promise<string> {
  const { status, text } = call(options)
  if (status !== Abi.status.theme) return text
  const theme = await files[text]?.()
  themes.set(text, JSON.stringify(theme))
  return draw(options)
}

function call(options: draw.Options, theme = '') {
  const { appearance = 'auto', chart, module, output, width = 0 } = options
  const encoder = new TextEncoder()
  const { bytes, status } = library.call({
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

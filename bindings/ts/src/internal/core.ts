/** @module Calls the WebAssembly core. It converts values and maps errors, and decides nothing. */
import * as Errors from '../errors.js'
import * as Abi from './abi.js'
import * as Library from './library.js'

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

/** Turns a chart into one text. */
export function draw(options: draw.Options): string {
  const { appearance = 'auto', chart, module, output, width = 0 } = options
  const { bytes, status } = library.call({
    args: [
      new TextEncoder().encode(chart),
      Abi.output[output],
      Abi.appearance[appearance],
      width,
    ],
    module,
    name: 'sanguine_draw',
  })
  const text = new TextDecoder().decode(bytes)
  if (status === Abi.status.invalid) throw new Errors.ChartError(JSON.parse(text))
  return text
}

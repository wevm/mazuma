/**
 * Draws charts as PNG and WebP pictures, on a server and in a browser.
 * @module
 */
import type { Chart } from './chart.js'
import * as Errors from './errors.js'
import * as Abi from './internal/abi.js'
import * as Custom from './internal/custom.js'
import * as ImageAbi from './internal/image_abi.js'
import * as Library from './internal/library.js'

export { ChartError, CrashError, LoadError } from './errors.js'
export type { Source } from './internal/library.js'

const library = /* @__PURE__ */ Library.create(
  () => new URL('./internal/image.wasm', import.meta.url),
  "load() from '@wevm/sanguine/image'",
)

export declare namespace image {
  type Options = {
    /** The colors. A picture cannot follow the setting of its reader. @default 'light' */
    readonly appearance?: 'dark' | 'light' | undefined
    /** WebP is about a quarter smaller. Some programs for mail and chat show PNG only. @default 'png' */
    readonly format?: keyof typeof ImageAbi.format | undefined
    /** A compiled `image.wasm`, for a host that cannot compile at runtime. */
    readonly module?: WebAssembly.Module | undefined
    /** Pixels of the picture for each pixel of the chart, from 0.5 to 4. @default 2 */
    readonly scale?: number | undefined
  }
  type ErrorType = Errors.ChartError | Library.call.ErrorType
}

/**
 * Draws a chart as a picture, and returns the bytes of its file. The bytes are those of the command
 * line. Node, Bun, and Deno need no setup. In other hosts, wait for `load()` first, or pass
 * `module`.
 *
 * The letters are those of Inter. A character that Inter does not have, such as a Chinese one or an
 * emoji, becomes an empty box. A chart with functions in its marks throws a `ChartError`.
 */
export function image(chart: Chart, options: image.Options = {}): Uint8Array<ArrayBuffer> {
  const { appearance = 'light', format = 'png', module, scale = 2 } = options
  const { bytes, status } = library.call({
    args: [
      new TextEncoder().encode(Custom.encode(chart)),
      ImageAbi.format[format],
      Abi.appearance[appearance],
      scale,
      0,
    ],
    module,
    name: 'sanguine_image',
  })
  if (status === Abi.status.invalid)
    throw new Errors.ChartError(JSON.parse(new TextDecoder().decode(bytes)))
  return bytes.slice()
}

export declare namespace load {
  type ErrorType = Errors.LoadError
}

/** Loads the library for pictures once for the process. A failed load does not stop a later one. */
export function load(source: Library.Source = {}): Promise<void> {
  return library.load(source)
}

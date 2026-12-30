/** @module Calls the WebAssembly server. It converts values and errors, and decides nothing. */
import * as Errors from '../errors.js'
import * as Library from './library.js'
import * as Abi from './server_abi.js'

const library = /* @__PURE__ */ Library.create(() => new URL('./server.wasm', import.meta.url))

const empty = new Uint8Array(0)

/** What a host does next. */
export type Step =
  | { readonly bytes: Uint8Array<ArrayBuffer>; readonly type: 'answer' }
  | { readonly type: 'body' }
  | { readonly place: number; readonly type: 'chart' }

export declare namespace serve {
  type Options = {
    /** The path with its query. */
    readonly address: string
    /** The body, or the chart of the application as JSON. */
    readonly input?: Uint8Array | undefined
    /** Seconds that a cache keeps the chart of the application. */
    readonly maxAge?: number | undefined
    readonly method: string
    readonly module?: WebAssembly.Module | undefined
    readonly names: readonly string[]
    readonly step: keyof typeof Abi.step
  }
  type ErrorType = Errors.ChartError | Library.call.ErrorType
}

/** Runs one step of a request. */
export function serve(options: serve.Options): Step {
  const { address, input = empty, maxAge = 0, method, module, names, step } = options
  const encoder = new TextEncoder()
  const { bytes, length, status } = library.call({
    args: [
      Abi.step[step],
      encoder.encode(method),
      encoder.encode(address),
      encoder.encode(names.join('\n')),
      input,
      maxAge,
    ],
    module,
    name: 'sanguine_serve',
  })
  if (status === Abi.status.body) return { type: 'body' }
  if (status === Abi.status.chart) return { place: length, type: 'chart' }
  if (status === Abi.status.invalid) throw toError(bytes)
  return { bytes: bytes.slice(), type: 'answer' }
}

export declare namespace pack {
  type Options = {
    /** The chart as JSON. */
    readonly chart: string
    readonly module?: WebAssembly.Module | undefined
  }
  type ErrorType = Errors.ChartError | Library.call.ErrorType
}

/** Returns the payload of a chart. */
export function pack(options: pack.Options): string {
  const { chart, module } = options
  const args = [new TextEncoder().encode(chart)]
  const { bytes, status } = library.call({ args, module, name: 'sanguine_pack' })
  if (status === Abi.status.invalid) throw toError(bytes)
  return new TextDecoder().decode(bytes)
}

function toError(bytes: Uint8Array): Errors.ChartError {
  return new Errors.ChartError(JSON.parse(new TextDecoder().decode(bytes)))
}

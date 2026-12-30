/** @module Calls the WebAssembly core. It converts values and maps errors, and decides nothing. */
import * as Errors from '../errors.js'
import * as Abi from './abi.js'

type Exports = {
  readonly __wasm_call_ctors?: () => void
  readonly blood_alloc: (bytes: number, align: number) => number
  readonly blood_free: (pointer: number, bytes: number) => void
  readonly memory: WebAssembly.Memory
  readonly sanguine_draw: (
    input: number,
    inputBytes: number,
    output: number,
    appearance: number,
    width: number,
    out: number,
    outBytes: number,
    length: number,
  ) => number
}

/** Where the core comes from. */
export type Source = {
  /** A compiled core, for a host that cannot compile at runtime, such as Cloudflare Workers. */
  readonly module?: WebAssembly.Module | undefined
  /** The address of `sanguine.wasm`. The default is the file beside the package. */
  readonly url?: string | URL | undefined
}

type Buffer = { readonly bytes: number; readonly pointer: number }

const align = 16
const firstBytes = 1 << 16

// One compiled module and one instance serve the whole process. The core keeps nothing between two
// calls, so sharing them changes no result.
let shared: WebAssembly.Module | undefined
let pending: Promise<void> | undefined
let running: { exports: Exports; module: WebAssembly.Module; out: Buffer } | undefined

/** Returns whether a call to `draw` needs no `load` first. */
export function isReady(): boolean {
  return shared !== undefined
}

/** Reads the core from the disk, or returns `undefined` in a host without one. */
function readFile(): WebAssembly.Module | undefined {
  const url = new URL('./sanguine.wasm', import.meta.url)
  const host = globalThis as {
    process?: { getBuiltinModule?: (name: string) => typeof import('node:fs') | undefined }
  }
  const fs = url.protocol === 'file:' ? host.process?.getBuiltinModule?.('node:fs') : undefined
  if (!fs) return undefined
  try {
    return new WebAssembly.Module(fs.readFileSync(url))
  } catch (cause) {
    throw new Errors.LoadError(`The core at ${url} did not load.`, { cause })
  }
}

async function fetchCore(url: string | URL): Promise<WebAssembly.Module> {
  try {
    const response = await fetch(url)
    if (!response.ok) throw new Error(`The server answered ${response.status}.`)
    // A server that does not know the type of the file blocks compilation from a stream.
    const isTyped = response.headers.get('content-type')?.startsWith('application/wasm')
    if (isTyped) return await WebAssembly.compileStreaming(response)
    return await WebAssembly.compile(await response.arrayBuffer())
  } catch (cause) {
    throw new Errors.LoadError(`The core at ${url} did not load.`, { cause })
  }
}

/** Loads the core once for the process. A failed load does not stop a later one. */
export async function load(source: Source = {}): Promise<void> {
  if (source.module) shared = source.module
  if (shared) return
  if (!source.url) shared = readFile()
  if (shared) return
  pending ??= fetchCore(source.url ?? new URL('./sanguine.wasm', import.meta.url))
    .then((module) => {
      shared = module
    })
    .finally(() => {
      pending = undefined
    })
  await pending
}

function start(module: WebAssembly.Module) {
  if (running?.module === module) return running
  const instance = new WebAssembly.Instance(module)
  const exports = instance.exports as unknown as Exports
  exports.__wasm_call_ctors?.()
  running = { exports, module, out: allocate(exports, firstBytes) }
  return running
}

function allocate(exports: Exports, bytes: number): Buffer {
  const pointer = exports.blood_alloc(bytes, align) >>> 0
  if (pointer === 0) throw new Errors.CrashError('The core has no memory left.')
  return { bytes, pointer }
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
  type ErrorType = Errors.ChartError | Errors.CrashError | Errors.LoadError
}

/** Turns a chart into one text. */
export function draw(options: draw.Options): string {
  const module = options.module ?? (shared ??= readFile())
  if (!module) {
    const advice = 'Wait for `load()` first, or pass `module`.'
    throw new Errors.LoadError(`The core is not ready. ${advice}`)
  }

  const { status, text } = (() => {
    try {
      return call(start(module), options)
    } catch (cause) {
      // Memory is in an unknown state after a trap.
      running = undefined
      if (cause instanceof Errors.CrashError) throw cause
      throw new Errors.CrashError('The core stopped while it drew a chart.', { cause })
    }
  })()
  if (status === Abi.status.invalid) throw new Errors.ChartError(JSON.parse(text))
  return text
}

function call(core: NonNullable<typeof running>, options: draw.Options) {
  const { exports } = core
  const chart = new TextEncoder().encode(options.chart)
  const input = allocate(exports, Math.max(chart.length, 1))
  const length = allocate(exports, 4)
  new Uint8Array(exports.memory.buffer, input.pointer).set(chart)

  // The core returns the size that it needs. The second call then has enough space.
  for (let attempt = 0; attempt < 2; attempt++) {
    const status = exports.sanguine_draw(
      input.pointer,
      chart.length,
      Abi.output[options.output],
      Abi.appearance[options.appearance ?? 'auto'],
      options.width ?? 0,
      core.out.pointer,
      core.out.bytes,
      length.pointer,
    )
    const bytes = new DataView(exports.memory.buffer).getUint32(length.pointer, true)
    if (status === Abi.status.grow) {
      exports.blood_free(core.out.pointer, core.out.bytes)
      core.out = allocate(exports, bytes)
      continue
    }
    const text = new TextDecoder().decode(
      new Uint8Array(exports.memory.buffer, core.out.pointer, bytes),
    )
    exports.blood_free(input.pointer, input.bytes)
    exports.blood_free(length.pointer, length.bytes)
    return { status, text }
  }
  throw new Errors.CrashError('The core did not accept its own size.')
}

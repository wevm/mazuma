/** @module Loads a WebAssembly library, and calls its functions. It converts values only. */
import * as Errors from '../errors.js'
import * as Abi from './abi.js'

type Exports = {
  readonly __wasm_call_ctors?: () => void
  readonly blood_alloc: (bytes: number, align: number) => number
  readonly blood_free: (pointer: number, bytes: number) => void
  readonly memory: WebAssembly.Memory
}

/** Where a library comes from. */
export type Source = {
  /** A compiled core, for a host that cannot compile at runtime, such as Cloudflare Workers. */
  readonly module?: WebAssembly.Module | undefined
  /** The address of the `.wasm` file. The default is the file beside the package. */
  readonly url?: string | URL | undefined
}

export type Library = {
  /** Calls a function, and waits for no load. */
  readonly call: (options: call.Options) => call.Result
  /** Returns whether a call needs no `load` first. */
  readonly isReady: () => boolean
  /** Loads the library once for the process. A failed load does not stop a later one. */
  readonly load: (source?: Source) => Promise<void>
}

export declare namespace call {
  type Options = {
    /** The arguments before the output. Bytes become a pointer and a length. */
    readonly args: readonly (number | Uint8Array)[]
    readonly module?: WebAssembly.Module | undefined
    /** The name of the export. */
    readonly name: string
  }
  type Result = {
    /** The output, in memory that the next call can change. */
    readonly bytes: Uint8Array<ArrayBuffer>
    /** The number that the function wrote beside the output. */
    readonly length: number
    readonly status: number
  }
  type ErrorType = Errors.CrashError | Errors.LoadError
}

type Buffer = { readonly bytes: number; readonly pointer: number }

const align = 16
const firstBytes = 1 << 16
// Memory never shrinks. A Worker has 128 MB, so an instance above this size serves no other call.
const keptBytes = 1 << 25

/** Returns the file system for an address on the disk, or `undefined` in a host without one. */
function openDisk(url: URL): typeof import('node:fs') | undefined {
  const host = globalThis as {
    process?: { getBuiltinModule?: (name: string) => typeof import('node:fs') | undefined }
  }
  return url.protocol === 'file:' ? host.process?.getBuiltinModule?.('node:fs') : undefined
}

/** Reads a file of the package as text. A bundler does not follow the address. */
export function readText(place: string): string | undefined {
  const url = new URL(place, import.meta.url)
  return openDisk(url)?.readFileSync(url, 'utf8')
}

/** Reads a library from the disk, or returns `undefined` in a host without one. */
function readFile(url: URL): WebAssembly.Module | undefined {
  const fs = openDisk(url)
  if (!fs) return undefined
  try {
    return new WebAssembly.Module(fs.readFileSync(url))
  } catch (cause) {
    throw new Errors.LoadError(`The core at ${url} did not load.`, { cause })
  }
}

async function fetchFile(url: string | URL): Promise<WebAssembly.Module> {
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

function allocate(exports: Exports, bytes: number): Buffer {
  const pointer = exports.blood_alloc(bytes, align) >>> 0
  if (pointer === 0) throw new Errors.CrashError('The core has no memory left.')
  return { bytes, pointer }
}

type Running = { readonly exports: Exports; readonly module: WebAssembly.Module; out: Buffer }

function start(module: WebAssembly.Module): Running {
  const instance = new WebAssembly.Instance(module)
  const exports = instance.exports as unknown as Exports
  exports.__wasm_call_ctors?.()
  return { exports, module, out: allocate(exports, firstBytes) }
}

/** Copies the arguments into memory, and calls the function until its output fits. */
function run(core: Running, options: call.Options): call.Result {
  const { exports } = core
  const functions = exports as unknown as Record<string, (...args: number[]) => number>
  const invoke = functions[options.name]
  if (!invoke) throw new Errors.LoadError(`The module has no ${options.name}.`)

  const inputs: Buffer[] = []
  const args = options.args.flatMap((arg) => {
    if (typeof arg === 'number') return [arg]
    const input = allocate(exports, Math.max(arg.length, 1))
    new Uint8Array(exports.memory.buffer, input.pointer).set(arg)
    inputs.push(input)
    return [input.pointer, arg.length]
  })
  const size = allocate(exports, 4)

  // The library returns the size that it needs. The second call then has enough space.
  for (let attempt = 0; attempt < 2; attempt++) {
    const status = invoke(...args, core.out.pointer, core.out.bytes, size.pointer)
    const { buffer } = exports.memory
    const length = new DataView(buffer).getUint32(size.pointer, true)
    if (status === Abi.status.grow) {
      exports.blood_free(core.out.pointer, core.out.bytes)
      core.out = allocate(exports, length)
      continue
    }
    for (const { bytes, pointer } of [...inputs, size]) exports.blood_free(pointer, bytes)
    const bytes = new Uint8Array(buffer, core.out.pointer, Math.min(length, core.out.bytes))
    return { bytes, length, status }
  }
  throw new Errors.CrashError('The core did not accept its own size.')
}

/**
 * Prepares a library. `file` returns the address of the file beside the package, and `advice` is
 * the call that loads it. One compiled module and one instance serve the whole process. A library
 * keeps nothing between two calls, so this changes no result.
 */
export function create(file: () => URL, advice = 'load()'): Library {
  let shared: WebAssembly.Module | undefined
  let pending: Promise<void> | undefined
  let running: Running | undefined
  return {
    call(options) {
      const module = options.module ?? (shared ??= readFile(file()))
      if (!module) {
        const way = `Wait for \`${advice}\` first, or pass \`module\`.`
        throw new Errors.LoadError(`The core is not ready. ${way}`)
      }
      try {
        if (running?.module !== module) running = start(module)
        const result = run(running, options)
        if (result.bytes.buffer.byteLength > keptBytes) running = undefined
        return result
      } catch (cause) {
        // Memory is in an unknown state after a trap.
        running = undefined
        if (cause instanceof Errors.CrashError || cause instanceof Errors.LoadError) throw cause
        throw new Errors.CrashError('The core stopped while it drew a chart.', { cause })
      }
    },

    isReady: () => shared !== undefined,

    async load(source = {}) {
      if (source.module) shared = source.module
      if (shared) return
      if (!source.url) shared = readFile(file())
      if (shared) return
      pending ??= fetchFile(source.url ?? file())
        .then((module) => {
          shared = module
        })
        .finally(() => {
          pending = undefined
        })
      await pending
    },
  }
}

/**
 * @module Runs the library in Blood that turns shapes into the pixels of a
 * picture.
 */

type Exports = {
  readonly blood_alloc: (bytes: number, align: number) => number
  readonly blood_free: (pointer: number, bytes: number) => void
  readonly memory: WebAssembly.Memory
} & Readonly<Record<string, (...args: readonly number[]) => number>>

/** The picture library did not load, or it stopped. */
export class LibraryError extends Error {
  override readonly name = 'Picture.LibraryError'
  /** The address of the library, when it did not load. */
  readonly source: string | undefined
  constructor(options: LibraryError.Options) {
    const { cause, message, source } = options
    super(message, { cause })
    this.source = source
  }
}

export declare namespace LibraryError {
  type Options = {
    readonly cause?: unknown
    readonly message: string
    readonly source?: string | undefined
  }
}

let shared: WebAssembly.Module | undefined

/**
 * Loads the library once for the process. A failed load does not stop a later
 * one.
 */
export async function load(
  source: WebAssembly.Module | string | URL = file(),
): Promise<void> {
  if (source instanceof WebAssembly.Module) shared = source
  if (shared) return
  try {
    const response = await fetch(source as string | URL)
    if (!response.ok) throw new Error(`The server answered ${response.status}.`)
    shared = await WebAssembly.compile(await response.arrayBuffer())
  } catch (cause) {
    throw new LibraryError({
      cause,
      message: `The picture library at ${source} did not load.`,
      source: `${source}`,
    })
  }
}

export declare namespace load {
  type ErrorType = LibraryError
}

/** The answer of the library. It is a picture, or a mistake as JSON. */
export type Answer = {
  readonly bytes: Uint8Array<ArrayBuffer>
  readonly isMistake: boolean
}

const align = 16
const grow = 2

/**
 * Calls a function with a text and with numbers. Each call has an instance of
 * its own, because a picture takes up to 80 MB, and the memory of an instance
 * never shrinks.
 */
export function call(
  name: string,
  text: string,
  numbers: readonly number[],
  module?: WebAssembly.Module,
): Answer {
  const own = module ?? (shared ??= readFile())
  if (!own)
    throw new LibraryError({
      message:
        'The picture library is not ready. Wait for `Picture.load()`, or pass ' +
        '`module`.',
    })
  const {
    blood_alloc: allocate,
    memory,
    ...exports
  } = new WebAssembly.Instance(own).exports as unknown as Exports
  exports['__wasm_call_ctors']?.()
  const input = new TextEncoder().encode(text)
  const start = allocate(input.length, align)
  new Uint8Array(memory.buffer, start).set(input)
  const size = allocate(4, align)
  try {
    // The library returns the size that it needs. The second call then has
    // enough space.
    for (let room = 1 << 20; ;) {
      const out = allocate(room, align)
      const status = exports[name]!(
        start,
        input.length,
        ...numbers,
        out,
        room,
        size,
      )
      const length = new DataView(memory.buffer).getUint32(size, true)
      if (status !== grow)
        return {
          bytes: new Uint8Array(memory.buffer, out, length).slice(),
          isMistake: !!status,
        }
      room = length
    }
  } catch (cause) {
    throw new LibraryError({ cause, message: 'The picture library stopped.' })
  }
}

function file() {
  return new URL('../image.wasm', import.meta.url)
}

/**
 * Reads the library from the disk of Node, Bun, or Deno. A browser has none.
 */
function readFile(): WebAssembly.Module | undefined {
  const url = file()
  const { process } = globalThis as {
    readonly process?:
      | {
          getBuiltinModule?:
            | ((name: string) => typeof import('node:fs'))
            | undefined
        }
      | undefined
  }
  const fs =
    url.protocol === 'file:'
      ? process?.getBuiltinModule?.('node:fs')
      : undefined
  return fs && new WebAssembly.Module(fs.readFileSync(url))
}

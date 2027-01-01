/**
 * @module Runs the library in Blood that turns shapes into the pixels of a
 * picture.
 */
import type * as Fs from 'node:fs'

/** What the library exports. */
type Exports = {
  readonly __wasm_call_ctors?: (() => void) | undefined
  readonly blood_alloc: (bytes: number, align: number) => number
  readonly memory: WebAssembly.Memory
} & Readonly<Record<Paint, (...args: readonly number[]) => number>>

/** Paints the text of a chart file, or the shapes of a drawn chart. */
type Paint = 'sanguine_image' | 'sanguine_paint'

/**
 * The picture library did not load, or it stopped.
 *
 * @example
 * ```ts
 * import { Picture } from '@wevm/sanguine/image'
 *
 * await Picture.load('/files/image.wasm').catch((error) => {
 *   if (error instanceof Picture.LibraryError) return error.source
 *   throw error
 * })
 * // '/files/image.wasm'
 * ```
 */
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
    /** The error that came before it. */
    readonly cause?: unknown
    /** What failed, for a person. */
    readonly message: string
    /** The address of the library, when it did not load. */
    readonly source?: string | undefined
  }
}

let shared: WebAssembly.Module | undefined

/**
 * Loads the library once for the process. A browser needs it before the first
 * picture, and Node, Bun, and Deno do not. A failed load does not stop a later
 * one.
 *
 * @example
 * ```ts
 * import { Bar } from '@wevm/sanguine'
 * import { Picture } from '@wevm/sanguine/image'
 *
 * await Picture.load()
 * const bytes = Picture.toBytes({
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [Bar.create({ x: 'month', y: 'revenue' })],
 * })
 *
 * URL.createObjectURL(new Blob([bytes], { type: 'image/png' }))
 * // 'blob:https://example.com/…'
 * ```
 *
 * @param source - The address of `image.wasm`, or the compiled library. Without
 * it, the file lies beside this module.
 * @returns A promise that ends when `Picture.toBytes` can draw.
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
  /** The file of the picture, or the JSON of the mistake. */
  readonly bytes: Uint8Array<ArrayBuffer>
  /** Whether the bytes describe a mistake. */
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
  name: Paint,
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
    __wasm_call_ctors: start,
    blood_alloc: allocate,
    [name]: paint,
    memory,
  } = new WebAssembly.Instance(own).exports as unknown as Exports
  start?.()
  const input = new TextEncoder().encode(text)
  const place = allocate(input.length, align)
  new Uint8Array(memory.buffer, place).set(input)
  const size = allocate(4, align)
  try {
    // The library returns the size that it needs. The second call then has
    // enough space.
    for (let room = 1 << 20; ;) {
      const out = allocate(room, align)
      const status = paint(place, input.length, ...numbers, out, room, size)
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

/** Returns the address of the library beside this module. */
function file(): URL {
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
          getBuiltinModule?: ((name: string) => typeof Fs) | undefined
        }
      | undefined
  }
  const fs =
    url.protocol === 'file:'
      ? process?.getBuiltinModule?.('node:fs')
      : undefined
  return fs && new WebAssembly.Module(fs.readFileSync(url))
}

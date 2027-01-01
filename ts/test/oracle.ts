// The core in Blood, compiled to WebAssembly. It is the reference for the
// TypeScript engine, and it runs in Node and in a page. `bun run build:blood`
// makes the library.

import type { Chart } from './file.js'

type Exports = {
  readonly blood_alloc: (bytes: number, align: number) => number
  readonly blood_free: (pointer: number, bytes: number) => void
  readonly memory: WebAssembly.Memory
  readonly sanguine_draw: (...args: readonly number[]) => number
}

/** The numbers of `src/host/contract.blood`. */
const outputs = { scene: 1, svg: 0, tooltip: 2 }
const appearances = { auto: 0, dark: 2, light: 1 }
const [invalid, grow] = [1, 2]

/** The core refuses a chart. */
export class CoreError extends Error {
  override readonly name = 'CoreError'
}

const file = new URL('./dist/oracle.wasm', import.meta.url)
let library: WebAssembly.Module | undefined
let instance: Exports | undefined

/** Loads the core in a page. Node reads it from the disk. */
export async function load(): Promise<void> {
  library ??= await WebAssembly.compile(await (await fetch(file)).arrayBuffer())
}

function start(): Exports {
  library ??= new WebAssembly.Module(
    process.getBuiltinModule('node:fs').readFileSync(file),
  )
  return new WebAssembly.Instance(library).exports as unknown as Exports
}

const read = (memory: WebAssembly.Memory, at: number, length: number) =>
  new TextDecoder().decode(new Uint8Array(memory.buffer, at, length))

let room = 1 << 20

function call(chart: object, output: number, appearance = 0): string {
  const input = new TextEncoder().encode(JSON.stringify(chart))
  const { blood_alloc, blood_free, memory, sanguine_draw } = (instance ??=
    start())
  const text = blood_alloc(input.length, 16)
  new Uint8Array(memory.buffer, text).set(input)
  const size = blood_alloc(4, 16)
  for (;;) {
    const out = blood_alloc(room, 16)
    let status: number
    try {
      status = sanguine_draw(
        text,
        input.length,
        output,
        appearance,
        out,
        room,
        size,
      )
    } catch (cause) {
      // A stop leaves the memory in an unknown state.
      instance = undefined
      throw cause
    }
    const length = new DataView(memory.buffer).getUint32(size, true)
    const found = status === grow ? '' : read(memory, out, length)
    blood_free(out, room)
    if (status === grow) {
      room = length
      continue
    }
    blood_free(text, input.length)
    blood_free(size, 4)
    if (status !== invalid) return found
    const { message, path } = JSON.parse(found)
    throw new CoreError(path ? `${path}: ${message}` : message)
  }
}

export type Appearance = keyof typeof appearances

/** Draws a chart file as SVG. */
export const render = (
  chart: Chart,
  options: { readonly appearance?: Appearance | undefined } = {},
): string => call(chart, outputs.svg, appearances[options.appearance ?? 'auto'])

export type Scene = {
  readonly axes: readonly {
    readonly domain: readonly [number, number]
    readonly name: string
    readonly names?: readonly string[] | undefined
    readonly range: readonly [number, number]
    readonly ticks: readonly number[]
    readonly type: string
  }[]
  readonly plot: Readonly<Record<'height' | 'width' | 'x' | 'y', number>>
}

/** Places the marks and the axes of a chart file. */
export const scene = (chart: Chart): Scene =>
  JSON.parse(call(chart, outputs.scene))

/**
 * A value: its series, text, value, row, x, y, the place of its shape, and its
 * name.
 */
type Reading = readonly [
  number,
  string,
  number,
  number,
  number,
  number,
  number,
  string?,
]

/** What a reader can point at. */
export type Tooltip = {
  readonly band: number
  readonly cursor: 'band' | 'cross' | 'none' | 'rule'
  /** How a pointer finds a stop around a circle. */
  readonly round?:
    | {
        readonly aim: string
        readonly center: readonly number[]
        readonly chain: 0 | 1
        readonly rings?: readonly number[] | undefined
      }
    | undefined
  readonly shared: 0 | 1
  readonly stops: readonly (readonly [
    x: number,
    y: number,
    title: string,
    total: string,
    readings: readonly Reading[],
  ])[]
  readonly veil: string
}

/**
 * Returns what the tooltip of a chart file shows, or `null` for a chart without
 * a value.
 */
export const tooltip = (chart: Chart): Tooltip | null =>
  JSON.parse(call(chart, outputs.tooltip))

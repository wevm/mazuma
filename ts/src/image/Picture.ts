/**
 * Draws charts as PNG and WebP pictures, on a server and in a browser.
 * @module
 */
import type * as Chart from '../Chart.js'
import type * as Scene from '../Scene.js'
import { FileError } from '../internal/json/reader.js'
import { place } from '../internal/layout.js'
import * as Library from '../internal/library.js'

export { FileError } from '../internal/json/reader.js'
export { LibraryError, load } from '../internal/library.js'

/**
 * Draws a chart as a picture, and returns the bytes of its file. The text of a
 * chart file has the bytes of the command line. Node, Bun, and Deno need no
 * setup. In other hosts, wait for `Picture.load()` first, or pass `module`.
 *
 * The letters are those of Inter. A character that Inter does not have, such as
 * a Chinese one or an emoji, becomes an empty box.
 *
 * @example
 * ```ts
 * import * as fs from 'node:fs'
 * import { Bar } from '@wevm/sanguine'
 * import { Picture } from '@wevm/sanguine/image'
 *
 * const bytes = Picture.toBytes({
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [Bar.create({ x: 'month', y: 'revenue' })],
 * })
 *
 * fs.writeFileSync('revenue.png', bytes)
 * // A PNG with 1,280 by 768 pixels.
 * ```
 *
 * @param chart - A chart, or the text of a chart file.
 * @param options - The colors, the format, and the size of the picture.
 * @returns The bytes of a PNG or of a WebP file.
 */
export function toBytes(
  chart: Chart.Chart | string,
  options: toBytes.Options = {},
): Uint8Array<ArrayBuffer> {
  const { appearance = 'light', format = 'png', module, scale = 2 } = options
  const numbers = [
    Number(format === 'webp'),
    appearance === 'dark' ? 2 : 1,
    scale,
  ]
  const { bytes, isMistake } =
    typeof chart === 'string'
      ? Library.call('sanguine_image', chart, [...numbers, 0], module)
      : Library.call(
          'sanguine_paint',
          write(place(chart, chart.width ?? 640)),
          numbers,
          module,
        )
  if (!isMistake) return bytes
  const { message, path } = JSON.parse(new TextDecoder().decode(bytes))
  throw new FileError({ path, reason: message })
}

export declare namespace toBytes {
  type ErrorType = Chart.layout.ErrorType | FileError | Library.LibraryError
  type Options = {
    /**
     * The colors. A picture cannot follow the setting of its reader.
     * @default 'light'
     */
    readonly appearance?: 'dark' | 'light' | undefined
    /**
     * WebP is about a quarter smaller. Some programs for mail and chat show PNG
     * only.
     * @default 'png'
     */
    readonly format?: 'png' | 'webp' | undefined
    /** A compiled `image.wasm`, for a host that cannot compile at runtime. */
    readonly module?: WebAssembly.Module | undefined
    /**
     * Pixels of the picture for each pixel of the chart, from 0.5 to 4.
     * @default 2
     */
    readonly scale?: number | undefined
  }
}

/** Writes the shapes for the library. */
function write(scene: Scene.Scene): string {
  const { height, shapes, width } = scene
  // The library knows no group, and a group of this package has no attributes.
  const bare = (shape: Scene.Shape): readonly Scene.Shape[] => {
    const [name, attributes, content] = shape
    if (typeof content !== 'object')
      return name === 'g' ? [] : [[name, attributes, content]]
    const inside = content.flatMap(bare)
    return name === 'g' ? inside : [[name, attributes, inside]]
  }
  return JSON.stringify({ height, shapes: shapes.flatMap(bare), width })
}

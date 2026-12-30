// Reads the pictures that Playwright writes: 8 bits per channel, with or without opacity.

import * as assert from 'node:assert/strict'
import * as zlib from 'node:zlib'

export type Image = {
  /** Red, green, blue, and opacity of each pixel. */
  readonly data: Uint8Array
  readonly height: number
  readonly width: number
}

/** Returns the neighbor that predicts a byte best. PNG names this filter after Paeth. */
function predict(left: number, up: number, corner: number): number {
  const byLeft = Math.abs(up - corner)
  const byUp = Math.abs(left - corner)
  const byCorner = Math.abs(left + up - 2 * corner)
  if (byLeft <= byUp && byLeft <= byCorner) return left
  return byUp <= byCorner ? up : corner
}

/** Turns the differences of one row back into bytes. `above` is the row before it. */
function restore(filter: number, row: Uint8Array, above: Uint8Array, size: number): void {
  for (let i = 0; i < row.length; i++) {
    const left = i < size ? 0 : row[i - size]!
    const up = above[i]!
    if (filter === 1) row[i]! += left
    else if (filter === 2) row[i]! += up
    else if (filter === 3) row[i]! += (left + up) >> 1
    else if (filter === 4) row[i]! += predict(left, up, i < size ? 0 : above[i - size]!)
  }
}

/** Joins the compressed parts of the file. */
function readBody(file: Buffer): Buffer {
  const parts: Buffer[] = []
  for (let at = 8; at < file.length; at += file.readUInt32BE(at) + 12)
    if (file.toString('latin1', at + 4, at + 8) === 'IDAT')
      parts.push(file.subarray(at + 8, at + 8 + file.readUInt32BE(at)))
  return zlib.inflateSync(Buffer.concat(parts))
}

export function read(bytes: Uint8Array): Image {
  const file = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const [width, height] = [file.readUInt32BE(16), file.readUInt32BE(20)]
  const [depth, color, , , interlace] = file.subarray(24, 29)
  assert.equal(depth, 8)
  assert.equal(interlace, 0)
  assert.ok(color === 2 || color === 6, `The color type is ${color}.`)
  const size = color === 6 ? 4 : 3
  const body = readBody(file)
  const line = width * size
  assert.equal(body.length, (line + 1) * height)

  const data = new Uint8Array(width * height * 4).fill(255)
  let above: Uint8Array = new Uint8Array(line)
  for (let y = 0; y < height; y++) {
    const start = y * (line + 1)
    const row = body.subarray(start + 1, start + 1 + line)
    restore(body[start]!, row, above, size)
    for (let x = 0; x < width; x++)
      for (let i = 0; i < size; i++) data[(y * width + x) * 4 + i] = row[x * size + i]!
    above = row
  }
  return { data, height, width }
}

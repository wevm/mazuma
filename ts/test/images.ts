// Compares pictures with approved ones.

import * as fs from 'node:fs'
import * as path from 'node:path'
import { type ExpectStatic, inject } from 'vite-plus/test'
import { output, root } from './package.js'
import * as Png from './png.js'

declare module 'vite-plus/test' {
  interface Matchers<
    R extends void | Promise<void> = void | Promise<void>,
    T = unknown,
  > {
    /**
     * Compares a picture with `<module>.images/<name>.png` beside the test.
     * `-u` replaces the approved picture. Look at each new one first. A failure
     * leaves the new one in `test/dist/images`.
     */
    toMatchImage: (name: string) => R
  }
}

// A pixel differs when one channel moves by more than this. Smaller moves come
// from antialiasing.
const channelLimit = 32
// The largest share of pixels that can differ.
const shareLimit = 0.0005

/** Returns the share of pixels that differ, or 1 when the sizes differ. */
export function compare(a: Png.Image, b: Png.Image): number {
  if (a.width !== b.width || a.height !== b.height) return 1
  let count = 0
  for (let at = 0; at < a.data.length; at += 4)
    for (let i = at; i < at + 4; i++)
      if (Math.abs(a.data[i]! - b.data[i]!) > channelLimit) {
        count += 1
        break
      }
  return count / (a.width * a.height)
}

type State = ReturnType<ExpectStatic['getState']>

export function toMatchImage(this: State, image: Uint8Array, name: string) {
  const test = this.testPath ?? ''
  const approved = path.join(
    test.replace(/\.test\.tsx?$/, '.images'),
    `${name}.png`,
  )
  if (inject('isUpdate')) {
    fs.mkdirSync(path.dirname(approved), { recursive: true })
    fs.writeFileSync(approved, image)
    return { message: () => '', pass: true }
  }
  const isKnown = fs.existsSync(approved)
  const known = isKnown ? fs.readFileSync(approved) : undefined
  const isSame = known?.equals(image)
  const share = isSame
    ? 0
    : known
      ? compare(Png.read(image), Png.read(known))
      : 1
  const pass = share <= shareLimit
  const made = path.join(
    output,
    'images',
    path.basename(test).split('.')[0]!,
    `${name}.png`,
  )
  if (!pass) {
    fs.mkdirSync(path.dirname(made), { recursive: true })
    fs.writeFileSync(made, image)
  }
  const reason = isKnown
    ? `${(share * 100).toFixed(3)}% of its pixels differ`
    : 'none is approved'
  const place = path.relative(root, made)
  return {
    message: () => `${name}: ${reason}. ${place} holds the new picture.`,
    pass,
  }
}

/** The limits for the paint of two programs that draw the same marks. */
export type Paint = {
  /**
   * A channel can move by this much. Antialiasing rounds in another way for
   * each path.
   */
  readonly channelLimit: number
  /**
   * Each pixel needs its color within this distance in the other picture, in
   * pixels.
   */
  readonly reach: number
}

/** Returns whether a color lies between the colors around a place. */
function isNear(
  color: Uint8Array,
  to: Png.Image,
  x: number,
  y: number,
  paint: Paint,
): boolean {
  const { channelLimit, reach } = paint
  // A soft edge has a color between the two sides of the edge.
  const low = [255, 255, 255]
  const high = [0, 0, 0]
  for (let dy = -reach; dy <= reach; dy++)
    for (let dx = -reach; dx <= reach; dx++)
      for (let i = 0; i < 3; i++) {
        const near = to.data[((y + dy) * to.width + x + dx) * 4 + i] ?? 255
        low[i] = Math.min(low[i]!, near)
        high[i] = Math.max(high[i]!, near)
      }
  return [0, 1, 2].every(
    (i) =>
      color[i]! >= low[i]! - channelLimit &&
      color[i]! <= high[i]! + channelLimit,
  )
}

/**
 * Returns the share of the painted pixels without a partner, in both
 * directions.
 */
export function comparePaint(a: Png.Image, b: Png.Image, paint: Paint): number {
  // A picture of 184.7 pixels can have 185 or 186 rows.
  if (a.width !== b.width || Math.abs(a.height - b.height) > 1) return 1
  let painted = 0
  let missed = 0
  for (const [from, to] of [
    [a, b],
    [b, a],
  ] as const)
    for (let y = 0; y < from.height; y++)
      for (let x = 0; x < from.width; x++) {
        const at = (y * from.width + x) * 4
        const color = from.data.subarray(at, at + 3)
        if (color.every((value) => value > 250)) continue
        painted += 1
        // Most pixels are equal, and the search around the others takes long.
        const isEqual = color.every((value, i) => value === to.data[at + i])
        if (!isEqual && !isNear(color, to, x, y, paint)) missed += 1
      }
  return painted === 0 ? 1 : missed / painted
}

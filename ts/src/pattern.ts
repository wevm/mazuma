/** @module Patterns that separate bars and areas without a color. */
import { addServer } from './internal/defs.js'
import { veil } from './internal/paint.js'
import type { Texture } from './internal/types.js'

/** Repeats a tile over a pale ground, such as `pattern(dots)`. */
export function pattern(tile: pattern.Tile): Texture {
  const { line, path, size = 8 } = tile
  return (scene, paint, opacity, place) => {
    if (typeof place === 'object') return undefined
    const own = veil(paint, opacity)
    const ground = {
      width: size,
      height: size,
      fill: veil(paint, opacity * 0.16),
    }
    const drawn = { 'stroke-width': line, fill: 'none', stroke: own }
    const pen = line === undefined ? { fill: own } : drawn
    return addServer(scene, [
      'pattern',
      { width: size, height: size, patternUnits: 'userSpaceOnUse' },
      [
        ['rect', ground],
        ['path', { d: path, ...pen }],
      ],
    ])
  }
}

export declare namespace pattern {
  type Tile = {
    /** The width of the line along the outline. Without it, the outline is full. */
    readonly line?: number | undefined
    /** An outline in the syntax of an SVG path. */
    readonly path: string
    /** The side of the tile in pixels. @default 8 */
    readonly size?: number | undefined
  }
}

export const checkers: pattern.Tile = { path: 'M0 0H4V4H0ZM4 4H8V8H4Z' }
export const cross: pattern.Tile = {
  line: 1,
  path: 'M-1 -1L8 8M-1 8L8 -1',
  size: 7,
}
export const diagonal: pattern.Tile = {
  line: 1.5,
  path: 'M-2 2L2 -2M-1 7L7 -1M4 8L8 4',
  size: 6,
}
export const dots: pattern.Tile = {
  path: 'M1.5 3A1.5 1.5 0 0 1 4.5 3A1.5 1.5 0 0 1 1.5 3Z',
  size: 6,
}
export const grid: pattern.Tile = { line: 1, path: 'M0 3H6M3 0V6', size: 6 }
export const stripes: pattern.Tile = { line: 1.5, path: 'M0 2.5H5', size: 5 }
export const waves: pattern.Tile = { line: 1.5, path: 'M0 4Q2 1 4 4T8 4' }

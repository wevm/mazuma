/**
 * @module The colors, the gradients, the patterns, and the paint of a mark in
 * chart files.
 */
import * as Look from '../../Look.js'
import * as Texture from '../../Texture.js'
import type * as Theme from '../../Theme.js'
import { tintOf } from '../tint.js'
import * as Reader from './reader.js'

/** Reads a color for light and for dark pages. */
export function paintOf(own: Reader.Reader): Theme.Paint {
  const [light, dark] = [
    Reader.text(own, 'color') ?? '',
    Reader.text(own, 'dark'),
  ]
  const color = colorOf(light, own.place('color'))
  return [color, dark === undefined ? color : colorOf(dark, own.place('dark'))]
}

/** Reads `#RRGGBB`. */
export function colorOf(text: string, path: string): string {
  if (isHex(text)) return text.toLowerCase()
  throw new Reader.FileError({
    path,
    reason: 'expected a color such as "#0088FF"',
  })
}

/** Returns the field that names the series, or a color. */
export function fillOf(
  own: Reader.Reader,
  theme: Theme.Theme,
): Theme.Paint | string | undefined {
  const { fill } = own.value
  if (typeof fill === 'string' && fill.startsWith('#'))
    throw new Reader.FileError({
      path: own.place('fill'),
      reason: `a color is an object: {"color": "${fill}"}`,
    })
  if (fill === undefined || typeof fill === 'string') return fill
  if (typeof fill !== 'object' || fill === null || Array.isArray(fill))
    throw new Reader.FileError({
      path: own.place('fill'),
      reason: 'expected a field, a color, or a series',
    })
  const inside = openFill(own)
  const series = Reader.number(inside, 'series', 0, 63)
  if (series !== undefined) {
    const [light, dark, ...opacities] = tintOf(theme, Math.floor(series))
    // Two places can have one color, and the number keeps their series apart.
    return [
      light,
      dark,
      opacities[0],
      opacities[1],
      Math.floor(series),
    ] as unknown as Theme.Paint
  }
  const { color, gradient, pattern } = inside.value
  // A texture alone keeps the color that the theme picks.
  const hasTexture = gradient !== undefined || pattern !== undefined
  return color === undefined && hasTexture ? undefined : paintOf(inside)
}

/** Returns the pattern of a color. */
export function textureOf(own: Reader.Reader): Texture.Texture | undefined {
  const { pattern } = own.value
  if (pattern === undefined) return undefined
  const named = {
    checkers: Texture.checkers,
    cross: Texture.cross,
    diagonal: Texture.diagonal,
    dots: Texture.dots,
    grid: Texture.grid,
    level: Texture.stripes,
    waves: Texture.waves,
  }
  if (typeof pattern === 'string') {
    const names = Object.keys(named).sort().join(', ')
    const reason = `'${pattern}' is not a pattern, expected one of: ${names}`
    const tile = Reader.choice(own, 'pattern', named, reason)
    return tile && Texture.pattern(tile)
  }
  const tile = Reader.open(pattern, own.place('pattern'), 'line path size')
  const path = Reader.text(tile, 'path') ?? ''
  // The outline has commands and numbers only, so that it cannot end its
  // attribute.
  if (!/^m[mlhvcsqtaz0-9., -]*$/i.test(path))
    throw new Reader.FileError({
      path: tile.place('path'),
      reason: 'expected the commands and the numbers of an SVG path, M first',
    })
  const [line, size] = [
    Reader.number(tile, 'line', 0, 64),
    Reader.number(tile, 'size', 2, 64),
  ]
  return Texture.pattern({ line, path, size })
}

/**
 * Returns the paint of a mark. A mark without one has the look of the theme.
 * `axis` is the name of the axis that measures the mark.
 */
export function lookOf(
  own: Reader.Reader,
  theme: Theme.Theme,
  more: Look.create.Options = {},
  axis = 'y',
): Look.Look | undefined {
  const { dash, fill, stroke } = own.value
  const inside =
    typeof fill === 'object' && fill !== null ? openFill(own) : undefined
  const options: Look.create.Options = {
    ...more,
    dash:
      dash === undefined || typeof dash === 'boolean'
        ? dash
        : dashOf(own, 'dash'),
    ends: Reader.name(own, 'ends', ['flat', 'round']),
    fillOpacity: Reader.number(own, 'fill_opacity', 0, 1),
    opacity: Reader.number(own, 'opacity', 0, 1),
    stroke:
      stroke === undefined
        ? undefined
        : paintOf(Reader.open(stroke, own.place('stroke'), 'color dark')),
    strokeWidth: Reader.number(own, 'stroke_width', 0, 100),
    texture: inside && coverOf(inside, theme, axis),
  }
  const isPlain = Object.values(options).every((option) => option === undefined)
  return isPlain ? undefined : Look.create(options)
}

/** Reads the lengths of a dash and of the space after it. */
export function dashOf(
  own: Reader.Reader,
  key: string,
): readonly [number, number] {
  const items = Reader.list(own, key) ?? []
  const isLength = (item: unknown) =>
    typeof item === 'number' && item >= 0 && item <= 100
  if (items.length !== 2 || !items.every(isLength))
    throw new Reader.FileError({
      path: own.place(key),
      reason: 'expected two lengths from 0 to 100 pixels, such as [4, 3]',
    })
  const [on, off] = items as readonly [number, number]
  // A renderer draws each dash, so a tiny step would take a long time.
  if (on + off < 1)
    throw new Reader.FileError({
      path: own.place(key),
      reason: 'one step takes 1 pixel or more',
    })
  return [on, off]
}

/**
 * Returns what covers the color of a fill: its gradient, its pattern, or the
 * pattern of its place in the palette.
 */
function coverOf(
  own: Reader.Reader,
  theme: Theme.Theme,
  axis: string,
): Texture.Texture | undefined {
  const { gradient, series } = own.value
  if (gradient !== undefined) return gradientOf(own, axis)
  const texture = textureOf(own)
  if (texture || typeof series !== 'number') return texture
  return theme.sizes?.patterns?.[series % theme.series.length]
}

/** Opens a color, a gradient, a pattern, or a place in the palette. */
function openFill(reader: Reader.Reader): Reader.Reader {
  const {
    place,
    value: { fill },
  } = reader
  return Reader.open(fill, place('fill'), 'color dark gradient pattern series')
}

function isHex(text: unknown): text is string {
  return typeof text === 'string' && /^#[0-9a-f]{6}$/i.test(text)
}

/** Reads a gradient. `axis` measures the mark. */
function gradientOf(own: Reader.Reader, axis: string): Texture.Texture {
  const { place, value } = own
  if (value['pattern'] !== undefined)
    throw new Reader.FileError({
      path: place('pattern'),
      reason: 'a fill has a gradient or a pattern, and not both',
    })
  const inside = Reader.open(
    value['gradient'],
    place('gradient'),
    'angle space stops',
  )
  const space = Reader.name(inside, 'space', ['data', 'mark', 'plot'])
  const angle = Reader.number(inside, 'angle', -360, 360)
  const isData = space === 'data'
  if (isData && angle !== undefined)
    throw new Reader.FileError({
      path: inside.place('angle'),
      reason: 'a gradient over the data follows its axis, so it has no angle',
    })
  const stops = Reader.list(inside, 'stops') ?? []
  if (stops.length < 2 || stops.length > 32)
    throw new Reader.FileError({
      path: inside.place('stops'),
      reason: 'a gradient has 2 to 32 stops',
    })
  const most = isData ? 1e100 : 1
  const colors: Texture.gradient.Stop[] = []
  for (const [i, stop] of stops.entries()) {
    const fail = (reason: string) =>
      new Reader.FileError({ path: `${inside.place('stops')}[${i}]`, reason })
    const [at, color, opacity = 1, ...rest] = Array.isArray(stop) ? stop : []
    const isColor = color == null || color === 'background' || isHex(color)
    if (typeof at !== 'number' || typeof opacity !== 'number' || rest.length)
      throw fail('expected a stop such as [0, "#0088FF", 0.8]')
    if (!(at <= most && at >= (isData ? -most : 0)))
      throw fail('the place of a stop is a share from 0 to 1')
    if (!(opacity >= 0 && opacity <= 1))
      throw fail('the opacity of a stop is a share from 0 to 1')
    if (!isColor) throw fail('expected a stop such as [0, "#0088FF", 0.8]')
    if (at < (colors.at(-1)?.[0] ?? -most))
      throw new Reader.FileError({
        path: inside.place('stops'),
        reason: 'each stop lies at the place of the last one or after it',
      })
    colors.push([
      at,
      isHex(color) ? [color.toLowerCase(), color.toLowerCase()] : color,
      opacity,
    ])
  }
  return isData
    ? Texture.gradient({ axis: axis as 'y', stops: colors })
    : Texture.gradient({ angle, space, stops: colors })
}

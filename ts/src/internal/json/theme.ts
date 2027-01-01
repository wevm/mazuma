/** @module The theme, the corners, and the colors in chart files. */
import type * as Look from '../../Look.js'
import * as Theme from '../../Theme.js'
import * as Paints from './paints.js'
import * as Reader from './reader.js'

/** The keys of a chart that change its theme. */
export const keys = 'colors radius theme'

/** The numbers of a theme with their limits. */
const numbers: Readonly<
  Record<string, Readonly<Record<string, readonly [number, number]>>>
> = {
  area: { fade: [0, 1], opacity: [0, 1] },
  bar: {
    edge: [0, 400],
    group_gap: [0, 400],
    group_share: [0.01, 1],
    max_width: [1, 400],
    opacity: [0, 1],
    radius: [0, 100],
    share: [0.01, 1],
    stack_gap: [0, 400],
  },
  card: { edge: [0, 400], radius: [0, 100] },
  cell: { gap: [0, 400] },
  dot: { edge: [0, 400], size: [1, 400] },
  grid: { width: [0, 400] },
  hover: { dim: [0, 1], line: [0, 400], veil: [0, 1] },
  line: { width: [0.1, 400] },
  motion: {
    enter_s: [0, 2],
    fade_s: [0, 2],
    key_s: [0, 2],
    pointer_s: [0, 2],
    update_s: [0, 2],
  },
  rule: { width: [0, 400] },
  space: {
    header: [0, 400],
    inset: [0, 400],
    label: [0, 400],
    legend: [0, 400],
    padding: [0, 400],
    row: [8, 400],
    swatch: [2, 22],
  },
  tooltip: { edge: [0, 400], shadow: [0, 1] },
}

/** The keys of each section that are no plain number. */
const others: Readonly<Record<string, string>> = {
  colors: 'background baseline grid label quiet series',
  dot: 'hollow',
  fonts: 'number text title',
  grid: 'dash',
  rule: 'dash',
  text: 'axis caption label legend summary title tooltip tooltip_title',
  tooltip: 'background highlight radius',
}

/** Reads the look of a chart. A chart without one has the default theme. */
export function read(own: Reader.Reader): Theme.Theme {
  const { colors, radius, theme = {} } = own.value
  if ([colors, radius, own.value['theme']].every((key) => key === undefined))
    return Theme.preset
  const sections = [
    ...new Set([...Object.keys(numbers), ...Object.keys(others)]),
  ]
  const file = Reader.open(theme, 'theme', `name ${sections.join(' ')}`)
  Reader.text(file, 'name')
  const open = (name: string) => {
    const known = [
      ...Object.keys(numbers[name] ?? {}),
      others[name] ?? '',
    ].join(' ')
    const { [name]: section = {} } = file.value
    return Reader.open(section, `theme.${name}`, known)
  }
  const sizes = Object.fromEntries(
    sections.map((name) => {
      const section = open(name)
      const values = Object.entries(numbers[name] ?? {}).map(
        ([key, [least, most]]) => [
          camel(key),
          Reader.number(section, key, least, most),
        ],
      )
      return [
        name,
        Object.fromEntries(values.filter(([, value]) => value !== undefined)),
      ]
    }),
  ) as Record<string, Record<string, unknown>>
  const hollow = Reader.flag(open('dot'), 'hollow')
  if (hollow !== undefined) sizes['dot']!['hollow'] = hollow
  for (const name of ['grid', 'rule']) {
    const section = open(name)
    const { dash } = section.value
    if (dash !== undefined)
      sizes[name]!['dash'] = (
        dash === null ? null : Paints.dashOf(section, 'dash')
      ) as Look.Dash
  }
  setRadius(own, sizes)
  const panel = open('tooltip')
  const { background, highlight, radius: corners } = panel.value
  if (corners !== undefined && corners !== null)
    sizes['tooltip']!['radius'] = Reader.number(panel, 'radius', 0, 100)
  for (const [key, color] of Object.entries({ background, highlight }))
    if (color !== undefined)
      sizes['tooltip']![key] = colorOf(color, panel.place(key))
  const palette = paletteOf(open('colors'), colors)
  return Theme.create({
    ...Object.fromEntries(
      Object.keys(numbers).map((name) => [name, sizes[name]!]),
    ),
    colors: { ...colorsOf(open('colors')), series: palette?.paints },
    fonts: fontsOf(open('fonts')),
    patterns: palette?.patterns,
    text: textOf(open('text')),
  })
}

/**
 * Returns the name of a key in code. The seconds of a motion have no unit
 * there.
 */
function camel(key: string) {
  return key
    .replace(/_s$/, '')
    .replace(/_(.)/g, (_, letter: string) => letter.toUpperCase())
}

/**
 * Reads one radius for every corner, or one for the bars and one for the card.
 */
function setRadius(
  own: Reader.Reader,
  sizes: Record<string, Record<string, unknown>>,
): void {
  const { radius } = own.value
  if (radius === undefined) return
  const isNumber = typeof radius === 'number'
  const inside = isNumber ? own : Reader.open(radius, 'radius', 'bar card')
  for (const name of ['bar', 'card']) {
    const value = Reader.number(inside, isNumber ? 'radius' : name, 0, 100)
    if (value !== undefined) sizes[name]!['radius'] = value
  }
}

/**
 * Reads `#RRGGBB`, or one color for light surroundings and one for dark ones.
 */
function colorOf(
  value: unknown,
  path: string,
  hasPattern = false,
): Theme.Paint {
  if (typeof value === 'string') {
    const color = Paints.colorOf(value, path)
    return [color, color]
  }
  const own = Reader.open(
    value,
    path,
    'dark dark_opacity light light_opacity pattern',
  )
  if (!hasPattern && own.value['pattern'] !== undefined)
    throw new Reader.FileError({
      path: own.place('pattern'),
      reason: 'only a color of a series has a pattern',
    })
  const [light, dark] = ['light', 'dark'].map((key) =>
    Paints.colorOf(Reader.text(own, key) ?? '', own.place(key)),
  ) as [string, string]
  const [day, night] = ['light_opacity', 'dark_opacity'].map((key) =>
    Reader.number(own, key, 0, 1),
  )
  const color = [light, dark] as const
  return day === undefined && night === undefined
    ? color
    : [...color, day ?? 1, night ?? 1]
}

function colorsOf(own: Reader.Reader): Readonly<Record<string, Theme.Paint>> {
  const names = ['background', 'baseline', 'grid', 'label', 'quiet']
  const known = names.filter((name) => own.value[name] !== undefined)
  const paints = known.map(
    (name) => [name, colorOf(own.value[name], own.place(name))] as const,
  )
  // Every other color mixes with the card, so the card itself is solid.
  const [, , light = 1, dark = 1] = new Map(paints).get('background') ?? []
  if (Math.min(light as number, dark as number) < 1)
    throw new Reader.FileError({
      path: own.place('background'),
      reason: 'the background is solid, so it takes no opacity',
    })
  return Object.fromEntries(paints)
}

/**
 * Reads the colors of the series. The ones of a chart win over the ones of its
 * theme.
 */
function paletteOf(own: Reader.Reader, colors: unknown) {
  const preset = readPalette(own.value['series'], own.place('series'), false)
  return readPalette(colors, 'colors', true) ?? preset
}

function readPalette(list: unknown, path: string, isChart: boolean) {
  if (list === undefined) return undefined
  if (!Array.isArray(list))
    throw new Reader.FileError({ path, reason: 'expected a list' })
  if (!list.length || list.length > 64) {
    const owner = isChart
      ? 'a chart has 1 to 64 colors'
      : 'a theme has 1 to 64 colors for series'
    throw new Reader.FileError({ path, reason: owner })
  }
  const paints = list.map((color, i) => {
    const place = `${path}[${i}]`
    if (isChart && typeof color === 'object')
      return Paints.paintOf(Reader.open(color, place, 'color dark'))
    return colorOf(color, place, true)
  })
  const patterns = isChart
    ? undefined
    : list.map((color, i) => {
        if (typeof color !== 'object') return undefined
        const known = 'dark dark_opacity light light_opacity pattern'
        return Paints.textureOf(Reader.open(color, `${path}[${i}]`, known))
      })
  return { paints, patterns }
}

function fontsOf(
  own: Reader.Reader,
): NonNullable<Theme.create.Options['fonts']> {
  return Object.fromEntries(
    Object.keys(own.value).map((name) => {
      const font = Reader.open(
        own.value[name],
        own.place(name),
        'families letter stretch',
      )
      const { families } = font.value
      const isFamily = (family: unknown) =>
        typeof family === 'string' && /^[A-Za-z0-9 -]{1,64}$/.test(family)
      const fail = (reason: string) =>
        new Reader.FileError({ path: font.place('families'), reason })
      if (families !== undefined && !Array.isArray(families))
        throw fail('expected a list')
      if (!families?.length || families.length > 16)
        throw fail('a font has 1 to 16 families')
      if (!families.every(isFamily))
        throw fail(
          'the name of a font has 1 to 64 letters, digits, spaces, and hyphens',
        )
      const letter = Reader.number(font, 'letter', 0.2, 2)
      const stretch = Reader.number(font, 'stretch', 0.5, 2)
      if (letter !== undefined && stretch !== undefined) {
        const reason = 'a font has a fixed letter or a stretch, and not both'
        throw new Reader.FileError({ path: font.place('letter'), reason })
      }
      return [name, { families: families as string[], letter, stretch }]
    }),
  )
}

function textOf(own: Reader.Reader): NonNullable<Theme.create.Options['text']> {
  const kinds: Reader.Json = {
    tooltip: 'tooltipText',
    tooltip_title: 'tooltipTitle',
  }
  return Object.fromEntries(
    Object.keys(own.value).map((kind) => {
      const words = Reader.open(
        own.value[kind],
        own.place(kind),
        'case font line size weight',
      )
      const options = {
        case: Reader.name(words, 'case', ['authored', 'capitalize', 'upper']),
        font: Reader.name(words, 'font', ['number', 'text', 'title']),
        line: Reader.number(words, 'line', 6, 200),
        size: Reader.number(words, 'size', 6, 200),
        weight: Reader.name(words, 'weight', ['bold', 'regular', 'semibold']),
      }
      const known = Object.entries(options).filter(
        ([, option]) => option !== undefined,
      )
      return [kinds[kind] ?? kind, Object.fromEntries(known)]
    }),
  )
}

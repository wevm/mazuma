/** @module Makes a theme from what it changes. */
import { drawCard, frame, inCase } from './internal/frame.js'
import { solve } from './internal/paint.js'
import * as Text from './internal/text.js'
import type { Paint, Sizes, Texture, Theme } from './internal/types.js'
import { look } from './look.js'
import { preset } from './theme.js'
/** The text of the default theme. */
const texts = {
  axis: { font: 'text', line: 13, size: 11, weight: 'regular' },
  caption: { font: 'text', line: 18, size: 13, weight: 'regular' },
  label: { font: 'text', line: 13, size: 11, weight: 'semibold' },
  legend: { font: 'text', line: 18, size: 13, weight: 'regular' },
  summary: { font: 'number', line: 34, size: 28, weight: 'bold' },
  title: { font: 'title', line: 22, size: 17, weight: 'regular' },
  tooltipText: { font: 'text', line: 18, size: 13, weight: 'regular' },
  tooltipTitle: { font: 'text', line: 18, size: 13, weight: 'semibold' },
} as const

const weights = { bold: 700, regular: undefined, semibold: 600 } as const

/**
 * Changes the colors, the fonts, and the sizes of the default theme, such as
 * `theme({ bar: { radius: 4 } })`.
 */
export function theme(options: theme.Options): Theme {
  const {
    colors = {},
    fonts = {},
    patterns,
    text = {},
    tooltip = {},
    ...sizes
  } = options
  const paint = (color: theme.Color | undefined, own: Paint) =>
    color === undefined ? own : paintOf(color)
  const base = familiesOf(fonts.text)
  const types = Object.entries(texts).map(([kind, own]) => {
    const words = { ...own, ...text[kind as theme.Kind] } as theme.Words &
      typeof own
    const font = fonts[words.font]
    const family = familiesOf(font)
    const style = {
      'font-weight': weights[words.weight],
      'font-family':
        words.font === 'text' || family === base ? undefined : family,
    }
    const table = words.weight === 'regular' ? Text.regular : Text.semibold
    const { letter, stretch = 1 } = font ?? {}
    const letters: Text.Letters = (code) =>
      letter === undefined ? table(code) * stretch : letter * 1000
    const type: Text.Type = [
      words.size,
      words.line,
      letters,
      style,
      caseOf(words.case),
    ]
    return [kind, type] as const
  })
  return {
    background: paint(colors.background, preset.background),
    baseline: paint(colors.baseline, preset.baseline),
    font: base,
    drawCard,
    frame,
    inCase,
    grid: paint(colors.grid, preset.grid),
    label: paint(colors.label, preset.label),
    look: look(),
    numbers: familiesOf(fonts.number),
    quiet: paint(colors.quiet, preset.quiet),
    series: colors.series?.map(paintOf) ?? preset.series,
    sizes: {
      ...sizes,
      ...Object.fromEntries(types),
      patterns,
      tooltip: {
        ...tooltip,
        background: paint(tooltip.background, ['#ffffff', '#3a3a3c']),
        highlight: paint(tooltip.highlight, ['#767680', '#767680', 0.12, 0.24]),
      },
    },
  }
}

export declare namespace theme {
  /** A color as `[light, dark]`, with optional opacities from 0 to 1 after them. */
  type Color = Paint | string
  type Font = {
    /** The first font that a reader has wins. `system` is the font of the platform. */
    readonly families: readonly string[]
    /** The width of each letter as a share of its size, for a font with letters of one width. */
    readonly letter?: number | undefined
    /** How the widths of the letters differ from the system font. @default 1 */
    readonly stretch?: number | undefined
  }
  type Words = {
    readonly case?: 'authored' | 'capitalize' | 'upper' | undefined
    readonly font?: 'number' | 'text' | 'title' | undefined
    readonly line?: number | undefined
    readonly size?: number | undefined
    readonly weight?: 'bold' | 'regular' | 'semibold' | undefined
  }
  type Kind = keyof typeof texts
  type Options = Omit<Sizes, Kind> & {
    readonly colors?:
      | {
          readonly background?: Color | undefined
          readonly baseline?: Color | undefined
          readonly grid?: Color | undefined
          readonly label?: Color | undefined
          readonly quiet?: Color | undefined
          readonly series?: readonly Color[] | undefined
        }
      | undefined
    readonly fonts?: {
      readonly [name in 'number' | 'text' | 'title']?: Font | undefined
    }
    /** The pattern of each color in `colors.series`. */
    readonly patterns?: readonly (Texture | undefined)[] | undefined
    readonly text?: { readonly [kind in Kind]?: Words | undefined }
  }
}

/** Returns a color with the digits for a page. */
function paintOf(color: theme.Color): Paint {
  if (typeof color === 'string') return [color, color]
  const [, , light, dark] = color
  return light === undefined && dark === undefined
    ? color
    : solve(color, light ?? 1, dark ?? 1)
}

/** Returns the families for CSS. */
function familiesOf(font: theme.Font = { families: ['system'] }): string {
  const { families } = font
  const names = families.map((family) => {
    if (family === 'system') return preset.font
    // CSS accepts a name without quotes when it is one word that starts with a letter.
    return /^[A-Za-z][^ ]*$|^-apple-system$/.test(family)
      ? family
      : `'${family}'`
  })
  return names.join(', ')
}

/** Changes the letters from A to Z only, as every host does. */
function caseOf(
  name: theme.Words['case'],
): ((text: string) => string) | undefined {
  const toUpper = (letter: string) => letter.toUpperCase()
  if (name === 'upper') return (text) => text.replace(/[a-z]/g, toUpper)
  return name === 'capitalize'
    ? (text) => text.replace(/^[a-z]/, toUpper)
    : undefined
}

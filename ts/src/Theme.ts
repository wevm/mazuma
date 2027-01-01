/**
 * @module The colors, the fonts, and the sizes of a chart. The colors follow
 * Apple's Human Interface Guidelines.
 */
import type * as Axes from './Axes.js'
import type * as Chart from './Chart.js'
import * as Look from './Look.js'
import type * as Scene from './Scene.js'
import type * as Texture from './Texture.js'
import { drawCard, frame, inCase } from './internal/frame.js'
import { solve } from './internal/paint.js'
import * as Text from './internal/text.js'

/**
 * A color on light and on dark pages, as `#rrggbb`. A pale color has two more
 * digits for a page, and the same opacities as numbers for a picture.
 */
export type Paint = readonly [
  light: string,
  dark: string,
  lightOpacity?: number,
  darkOpacity?: number,
]

/** Returns the width of a letter in thousandths of the size of its text. */
export type Letters = (code: number) => number

/**
 * A kind of text: its size, the height of its line, and what differs from
 * regular text.
 */
export type Type = readonly [
  size: number,
  line: number,
  letters?: Letters | undefined,
  style?: Scene.Attributes | undefined,
  /** Changes the case of a title or of a name in the legend. */
  toCase?: ((text: string) => string) | undefined,
]

export type Sizes = {
  readonly area?:
    | {
        readonly fade?: number | undefined
        readonly opacity?: number | undefined
      }
    | undefined
  /** The labels and the titles of the axes. */
  readonly axis?: Type | undefined
  readonly bar?:
    | {
        readonly edge?: number | undefined
        readonly groupGap?: number | undefined
        readonly groupShare?: number | undefined
        readonly maxWidth?: number | undefined
        readonly opacity?: number | undefined
        readonly radius?: number | undefined
        readonly share?: number | undefined
        readonly stackGap?: number | undefined
      }
    | undefined
  readonly caption?: Type | undefined
  readonly card?:
    | {
        readonly edge?: number | undefined
        readonly radius?: number | undefined
      }
    | undefined
  readonly cell?: { readonly gap?: number | undefined } | undefined
  readonly dot?:
    | {
        readonly edge?: number | undefined
        readonly hollow?: boolean | undefined
        readonly size?: number | undefined
      }
    | undefined
  readonly grid?:
    | {
        readonly dash?: Look.Dash | undefined
        readonly width?: number | undefined
      }
    | undefined
  /**
   * What a tooltip does to the marks: two shares from 0 to 1, and the width of
   * its line.
   */
  readonly hover?:
    | {
        readonly dim?: number | undefined
        readonly line?: number | undefined
        readonly veil?: number | undefined
      }
    | undefined
  /** The values beside the marks, and the words beside a rule. */
  readonly label?: Type | undefined
  readonly legend?: Type | undefined
  readonly line?: { readonly width?: number | undefined } | undefined
  /** The times to settle in seconds. */
  readonly motion?:
    | {
        readonly enter?: number | undefined
        readonly fade?: number | undefined
        readonly key?: number | undefined
        readonly pointer?: number | undefined
        readonly update?: number | undefined
      }
    | undefined
  /** The pattern of each color in the palette. */
  readonly patterns?: readonly (Texture.Texture | undefined)[] | undefined
  readonly rule?:
    | {
        readonly dash?: Look.Dash | undefined
        readonly width?: number | undefined
      }
    | undefined
  readonly space?:
    | {
        readonly header?: number | undefined
        /**
         * The space before the first point of a line, and after the last one.
         */
        readonly inset?: number | undefined
        /** The space beside the labels of an axis. */
        readonly label?: number | undefined
        readonly legend?: number | undefined
        readonly padding?: number | undefined
        /** The height of one name beside level bars. */
        readonly row?: number | undefined
        readonly swatch?: number | undefined
      }
    | undefined
  readonly summary?: Type | undefined
  readonly title?: Type | undefined
  readonly tooltip?:
    | {
        readonly background?: Paint | undefined
        readonly edge?: number | undefined
        readonly highlight?: Paint | undefined
        /** The corners. Without them, the tooltip has the ones of the card. */
        readonly radius?: number | undefined
        /** The strength of the shadow, from 0 to 1. */
        readonly shadow?: number | undefined
      }
    | undefined
  readonly tooltipText?: Type | undefined
  readonly tooltipTitle?: Type | undefined
}

/**
 * What every part of a chart reads. The sizes have their home in the part that
 * uses them, and the function `Theme.create` replaces them.
 */
export type Theme = {
  readonly background: Paint
  /** The line at zero. */
  readonly baseline: Paint
  readonly font: string
  /** Draws the card of an own theme, with its corners and its line. */
  readonly drawCard?: ((scene: Scene.Scene) => void) | undefined
  /** Places the header and the axes with the sizes of an own theme. */
  readonly frame?: Axes.Frame | undefined
  readonly grid: Paint
  /** Changes the letters of the header. */
  readonly inCase?:
    | ((
        heading: Chart.Heading,
        sizes: Pick<Sizes, 'caption' | 'title'>,
      ) => Chart.Heading)
    | undefined
  /** The strongest text. */
  readonly label: Paint
  /**
   * The fonts of the numbers in a tooltip. Without them, it has the ones of its
   * text.
   */
  readonly numbers?: string | undefined
  /** Paints the marks without a paint of their own. */
  readonly look?: Look.Look | undefined
  /** Text that steps back, such as the labels of an axis. */
  readonly quiet: Paint
  readonly series: readonly Paint[]
  /** The sizes of an own theme. */
  readonly sizes?: Sizes | undefined
}

/**
 * The palette omits indigo and purple. A reader with color blindness cannot
 * tell them from blue.
 */
export const preset: Theme = {
  background: ['#ffffff', '#1c1c1e'],
  baseline: ['#c6c6c8', '#48484a'],
  font:
    "-apple-system, BlinkMacSystemFont, system-ui, 'Segoe UI', Roboto, 'Helvetica Neue', " +
    'sans-serif',
  grid: ['#3c3c4321', '#54545880', 0.13, 0.5],
  label: ['#000000', '#ffffff'],
  quiet: ['#6c6c70', '#aeaeb2'],
  series: [
    ['#0088ff', '#0091ff'],
    ['#ff8d28', '#ff9230'],
    ['#00c8b3', '#00dac3'],
    ['#ff2d55', '#ff375f'],
    ['#ffcc00', '#ffd600'],
  ],
}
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
 * `Theme.create({ bar: { radius: 4 } })`.
 */
export function create(options: create.Options): Theme {
  const {
    colors = {},
    fonts = {},
    patterns,
    text = {},
    tooltip = {},
    ...sizes
  } = options
  const paint = (color: create.Color | undefined, own: Paint) =>
    color === undefined ? own : paintOf(color)
  const base = familiesOf(fonts.text)
  const types = Object.entries(texts).map(([kind, own]) => {
    const words = { ...own, ...text[kind as create.Kind] } as create.Words &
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
    const letters: Letters = (code) =>
      letter === undefined ? table(code) * stretch : letter * 1000
    const type: Type = [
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
    look: Look.create(),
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

export declare namespace create {
  /**
   * A color as `[light, dark]`, with optional opacities from 0 to 1 after them.
   */
  type Color = Paint | string
  type Font = {
    /**
     * The first font that a reader has wins. `system` is the font of the
     * platform.
     */
    readonly families: readonly string[]
    /**
     * The width of each letter as a share of its size, for a font with letters
     * of one width.
     */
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
    readonly fonts?:
      | {
          readonly [name in 'number' | 'text' | 'title']?: Font | undefined
        }
      | undefined
    /** The pattern of each color in `colors.series`. */
    readonly patterns?: readonly (Texture.Texture | undefined)[] | undefined
    readonly text?: { readonly [kind in Kind]?: Words | undefined } | undefined
  }
}

/** Returns a color with the digits for a page. */
function paintOf(color: create.Color): Paint {
  if (typeof color === 'string') return [color, color]
  const [, , light, dark] = color
  return light === undefined && dark === undefined
    ? color
    : solve(color, light ?? 1, dark ?? 1)
}

/** Returns the families for CSS. */
function familiesOf(font: create.Font = { families: ['system'] }): string {
  const { families } = font
  const names = families.map((family) => {
    if (family === 'system') return preset.font
    // CSS accepts a name without quotes when it is one word that starts with a
    // letter.
    return /^[A-Za-z][^ ]*$|^-apple-system$/.test(family)
      ? family
      : `'${family}'`
  })
  return names.join(', ')
}

/** Changes the letters from A to Z only, as every host does. */
function caseOf(
  name: create.Words['case'],
): ((text: string) => string) | undefined {
  const toUpper = (letter: string) => letter.toUpperCase()
  if (name === 'upper') return (text) => text.replace(/[a-z]/g, toUpper)
  return name === 'capitalize'
    ? (text) => text.replace(/^[a-z]/, toUpper)
    : undefined
}

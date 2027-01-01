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

/**
 * The sizes that an own theme changes. Lengths are pixels, and shares go from 0
 * to 1. The defaults are the ones of the default theme.
 */
export type Sizes = {
  /** The space below a line. */
  readonly area?:
    | {
        /** The share of its opacity that an area has at its base. @default 1 */
        readonly fade?: number | undefined
        /** The opacity of an area below its line. @default 0.16 */
        readonly opacity?: number | undefined
      }
    | undefined
  /** The labels and the titles of the axes. */
  readonly axis?: Type | undefined
  /** The bars. */
  readonly bar?:
    | {
        /** The width of the line around a bar. @default 0 */
        readonly edge?: number | undefined
        /** The space between bars side by side. @default 2 */
        readonly groupGap?: number | undefined
        /**
         * The share of a position that bars side by side fill.
         * @default 0.76
         */
        readonly groupShare?: number | undefined
        /** The largest width of a bar. @default 56 */
        readonly maxWidth?: number | undefined
        /** The opacity of the inside of a bar. @default 1 */
        readonly opacity?: number | undefined
        /** The corners at the end of a bar. @default 0 */
        readonly radius?: number | undefined
        /** The share of a position that one bar fills. @default 0.68 */
        readonly share?: number | undefined
        /** Half of the space between two parts of a stack. @default 1.5 */
        readonly stackGap?: number | undefined
      }
    | undefined
  /** The subtitle, and the caption of the key number. */
  readonly caption?: Type | undefined
  /** The card behind the chart. */
  readonly card?:
    | {
        /** The width of the line around the card. @default 0 */
        readonly edge?: number | undefined
        /** The corners of the card. @default 0 */
        readonly radius?: number | undefined
      }
    | undefined
  /** The cells of a heatmap. */
  readonly cell?:
    | {
        /** The space between two cells. @default 2 */
        readonly gap?: number | undefined
      }
    | undefined
  /** The points. */
  readonly dot?:
    | {
        /** The width of the line around a point. @default 1 */
        readonly edge?: number | undefined
        /**
         * Whether the inside of a point has the color of the card.
         * @default false
         */
        readonly hollow?: boolean | undefined
        /** The diameter of a point. @default 8 */
        readonly size?: number | undefined
      }
    | undefined
  /** The gridlines. */
  readonly grid?:
    | {
        /** The dash of a gridline. @default null */
        readonly dash?: Look.Dash | undefined
        /** The width of a gridline. @default 1 */
        readonly width?: number | undefined
      }
    | undefined
  /**
   * What a tooltip does to the marks: two shares from 0 to 1, and the width of
   * its line.
   */
  readonly hover?:
    | {
        /**
         * The opacity of the other marks at the active position.
         * @default 0.55
         */
        readonly dim?: number | undefined
        /** The width of the line at the active position. @default 1.5 */
        readonly line?: number | undefined
        /**
         * How much the marks at the other positions step back.
         * @default 0.68
         */
        readonly veil?: number | undefined
      }
    | undefined
  /** The values beside the marks, and the words beside a rule. */
  readonly label?: Type | undefined
  /** The names of the series. */
  readonly legend?: Type | undefined
  /** The lines. */
  readonly line?:
    | {
        /** The width of a line. @default 2 */
        readonly width?: number | undefined
      }
    | undefined
  /** The times to settle in seconds. */
  readonly motion?:
    | {
        /** The time of the marks to enter. @default 0.32 */
        readonly enter?: number | undefined
        /** The time of a tooltip to appear. @default 0.16 */
        readonly fade?: number | undefined
        /** The time to follow a key. @default 0.1 */
        readonly key?: number | undefined
        /** The time to follow a pointer. @default 0.2 */
        readonly pointer?: number | undefined
        /** The time of the marks to move to new values. @default 0.32 */
        readonly update?: number | undefined
      }
    | undefined
  /** The pattern of each color in the palette. */
  readonly patterns?: readonly (Texture.Texture | undefined)[] | undefined
  /** The lines of `Rule.create`. */
  readonly rule?:
    | {
        /** The dash of a rule. @default [4, 3] */
        readonly dash?: Look.Dash | undefined
        /** The width of a rule. @default 1.5 */
        readonly width?: number | undefined
      }
    | undefined
  /** The space between the parts of the card. */
  readonly space?:
    | {
        /** The space below the title. @default 22 */
        readonly header?: number | undefined
        /**
         * The space before the first point of a line, and after the last one.
         */
        readonly inset?: number | undefined
        /** The space beside the labels of an axis. @default 8 */
        readonly label?: number | undefined
        /** The space beside the legend. @default 14 */
        readonly legend?: number | undefined
        /** The space between the card and its content. @default 20 */
        readonly padding?: number | undefined
        /** The height of one name beside level bars. @default 28 */
        readonly row?: number | undefined
        /** The size of a sample in the legend. @default 9 */
        readonly swatch?: number | undefined
      }
    | undefined
  /** The key number. */
  readonly summary?: Type | undefined
  /** The title. */
  readonly title?: Type | undefined
  /** The panel of `Panel.create`. */
  readonly tooltip?:
    | {
        /** The color of the panel. @default ['#ffffff', '#3a3a3c'] */
        readonly background?: Paint | undefined
        /** The width of the line around the panel. @default 0.5 */
        readonly edge?: number | undefined
        /**
         * The color behind the active row.
         * @default ['#767680', '#767680', 0.12, 0.24]
         */
        readonly highlight?: Paint | undefined
        /** The corners. Without them, the tooltip has the ones of the card. */
        readonly radius?: number | undefined
        /** The strength of the shadow, from 0 to 1. @default 1 */
        readonly shadow?: number | undefined
      }
    | undefined
  /** The values in the panel. */
  readonly tooltipText?: Type | undefined
  /** The name of the position in the panel. */
  readonly tooltipTitle?: Type | undefined
}

/**
 * What every part of a chart reads. The sizes have their home in the part that
 * uses them, and the function `Theme.create` replaces them.
 */
export type Theme = {
  /** The card. A point and a stacked area have a line in this color. */
  readonly background: Paint
  /** The line at zero. */
  readonly baseline: Paint
  /** The families of every text, as CSS writes them. */
  readonly font: string
  /** Draws the card of an own theme, with its corners and its line. */
  readonly drawCard?: ((scene: Scene.Scene) => void) | undefined
  /** Places the header and the axes with the sizes of an own theme. */
  readonly frame?: Axes.Frame | undefined
  /** The gridlines. */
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
  /** The colors of the series, in their order. */
  readonly series: readonly Paint[]
  /** The sizes of an own theme. */
  readonly sizes?: Sizes | undefined
}

/**
 * The default theme. The palette omits indigo and purple, because a reader with
 * color blindness cannot tell them from blue.
 *
 * @example
 * ```ts
 * import { Bar, Chart, Theme } from '@wevm/sanguine'
 *
 * // Draw on a cream card, and keep the other colors.
 * Chart.toSvg({
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [Bar.create({ x: 'month', y: 'revenue' })],
 *   theme: { ...Theme.preset, background: ['#fffaf0', '#1c1c1e'] },
 * })
 * ```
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
 * Changes the colors, the fonts, and the sizes of the default theme.
 *
 * @example
 * ```ts
 * import { Bar, Chart, Theme } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [Bar.create({ x: 'month', y: 'revenue' })],
 *   theme: Theme.create({
 *     bar: { radius: 4 },
 *     colors: { series: ['#3e63dd', '#ad5700'] },
 *     fonts: { title: { families: ['Georgia', 'system'] } },
 *   }),
 * })
 * ```
 *
 * @param options - What differs from the default theme.
 * @returns A theme for `theme` of a chart.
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
    /**
     * The letters from A to Z: as the author wrote them, with a capital at the
     * start, or all of them as capitals.
     * @default 'authored'
     */
    readonly case?: 'authored' | 'capitalize' | 'upper' | undefined
    /** Which of `fonts` the text has. Each kind has its own default. */
    readonly font?: 'number' | 'text' | 'title' | undefined
    /** The height of a line in pixels. */
    readonly line?: number | undefined
    /** The size of the letters in pixels. */
    readonly size?: number | undefined
    /** The strength of the letters. */
    readonly weight?: 'bold' | 'regular' | 'semibold' | undefined
  }
  type Kind = keyof typeof texts
  type Options = Omit<Sizes, Kind> & {
    /** The colors of the chart. Each one keeps its default without a value. */
    readonly colors?:
      | {
          /** The card. */
          readonly background?: Color | undefined
          /** The line at zero. */
          readonly baseline?: Color | undefined
          /** The gridlines. */
          readonly grid?: Color | undefined
          /** The strongest text. */
          readonly label?: Color | undefined
          /** Text that steps back, such as the labels of an axis. */
          readonly quiet?: Color | undefined
          /** The colors of the series, in their order. */
          readonly series?: readonly Color[] | undefined
        }
      | undefined
    /** The fonts of the numbers, of the other text, and of the titles. */
    readonly fonts?:
      | {
          readonly [name in 'number' | 'text' | 'title']?: Font | undefined
        }
      | undefined
    /** The pattern of each color in `colors.series`. */
    readonly patterns?: readonly (Texture.Texture | undefined)[] | undefined
    /** The size, the weight, and the font of each kind of text. */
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

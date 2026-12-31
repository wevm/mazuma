/** @module A theme file as types. The core checks each value, so these types hold no rules. */

/** One color for every page, or one for light pages and one for dark ones. */
export type Paint =
  | string
  | {
      readonly dark: string
      readonly dark_opacity?: number | undefined
      readonly light: string
      readonly light_opacity?: number | undefined
    }

/** A pattern that the format names, or a tile with an outline in the syntax of SVG. */
export type Pattern =
  | 'checkers'
  | 'cross'
  | 'diagonal'
  | 'dots'
  | 'grid'
  | 'level'
  | 'waves'
  | {
      /** The width of the line along the outline. Without it, the outline is full. */
      readonly line?: number | undefined
      readonly path: string
      /** The side of the tile in pixels. @default 8 */
      readonly size?: number | undefined
    }

/** Names of fonts, in the order of preference. `system` stands for the fonts of the platform. */
type Font = {
  readonly families: readonly string[]
  /** The width of every letter as a share of its size, for a font with equal widths. */
  readonly letter?: number | undefined
  /** How much wider the letters are than those of the system font. @default 1 */
  readonly stretch?: number | undefined
}

type Type = {
  readonly case?: 'authored' | 'capitalize' | 'upper' | undefined
  readonly font?: 'number' | 'text' | 'title' | undefined
  readonly line?: number | undefined
  readonly size?: number | undefined
  readonly weight?: 'bold' | 'regular' | 'semibold' | undefined
}

type Numbers<name extends string> = { readonly [key in name]?: number | undefined }

type Dashed = Numbers<'width'> & {
  /** The lengths of a dash and of the space after it. */
  readonly dash?: readonly [number, number] | null | undefined
}

/** A theme file. A key that it leaves out keeps the value of `system`. */
export type Theme = {
  readonly area?: Numbers<'fade' | 'opacity'> | undefined
  readonly bar?:
    | Numbers<
        | 'edge'
        | 'group_gap'
        | 'group_share'
        | 'max_width'
        | 'opacity'
        | 'radius'
        | 'share'
        | 'stack_gap'
      >
    | undefined
  readonly card?: Numbers<'edge' | 'radius'> | undefined
  readonly cell?: Numbers<'gap'> | undefined
  readonly colors?:
    | {
        readonly background?: Paint | undefined
        readonly baseline?: Paint | undefined
        readonly grid?: Paint | undefined
        readonly label?: Paint | undefined
        readonly quiet?: Paint | undefined
        readonly series?:
          | readonly (Paint | (Exclude<Paint, string> & { readonly pattern?: Pattern }))[]
          | undefined
      }
    | undefined
  readonly dot?: (Numbers<'edge' | 'size'> & { readonly hollow?: boolean | undefined }) | undefined
  readonly fonts?: { readonly [name in 'number' | 'text' | 'title']?: Font } | undefined
  readonly grid?: Dashed | undefined
  readonly hover?: Numbers<'dim' | 'line' | 'veil'> | undefined
  readonly line?: Numbers<'width'> | undefined
  /** Seconds. */
  readonly motion?: Numbers<'enter_s' | 'fade_s' | 'key_s' | 'pointer_s' | 'update_s'> | undefined
  readonly name?: string | undefined
  readonly rule?: Dashed | undefined
  readonly space?:
    | Numbers<'header' | 'inset' | 'label' | 'legend' | 'padding' | 'row' | 'swatch'>
    | undefined
  readonly text?:
    | {
        readonly [name in
          | 'axis'
          | 'caption'
          | 'label'
          | 'legend'
          | 'summary'
          | 'title'
          | 'tooltip'
          | 'tooltip_title']?: Type
      }
    | undefined
  readonly tooltip?:
    | (Numbers<'edge' | 'shadow'> & {
        readonly background?: Paint | undefined
        readonly highlight?: Paint | undefined
        readonly radius?: number | null | undefined
      })
    | undefined
}

/** A theme that every host knows. */
export type Name = 'blueprint' | 'ink' | 'soft' | 'system'

/** @module The chart format as types. The core checks each value, so these types hold no rules. */
import type { Moment, Moved } from './motion.js'
import type { Drawn, Item, Row, Value } from './scene.js'
import type { Pattern, Theme } from './theme.js'

export type { Drawn, Row, Value } from './scene.js'

/** A field of the data, a number in units of the axis, or a fixed name. */
export type Channel = number | string | { readonly value: string }

/** A color such as `#0088FF`, with another one for dark pages in `dark`. */
export type Ink = { readonly color: string; readonly dark?: string | undefined }

/**
 * The place of a color, the color, and its opacity. Without a color, the stop has the color of the
 * series. `background` is the color of the card.
 */
export type Stop = readonly [at: number, color?: string | null, opacity?: number]

export type Gradient = {
  /** Degrees, clockwise from the right. An angle of 45 runs from corner to corner. @default 90 */
  readonly angle?: number | undefined
  /** What the places count from: the mark, the plot, or the values of the axis. @default 'mark' */
  readonly space?: 'data' | 'mark' | 'plot' | undefined
  readonly stops: readonly Stop[]
}

type Texture = { readonly gradient?: Gradient | undefined; readonly pattern?: Pattern | undefined }

/** A field, a color, a place in the palette of the theme, or one of them with a texture. */
export type Fill =
  | string
  | Texture
  | (Ink & Texture)
  | (Texture & { readonly series: number })

export type Position =
  | 'bottom'
  | 'center'
  | 'inside_bottom'
  | 'inside_bottom_left'
  | 'inside_bottom_right'
  | 'inside_left'
  | 'inside_right'
  | 'inside_top'
  | 'inside_top_left'
  | 'inside_top_right'
  | 'left'
  | 'right'
  | 'top'

export type Curve =
  | 'basis'
  | 'basis_closed'
  | 'basis_open'
  | 'bump_x'
  | 'bump_y'
  | 'cardinal'
  | 'linear'
  | 'linear_closed'
  | 'monotone'
  | 'natural'
  | 'step'
  | 'step_after'
  | 'step_before'
  | { readonly tension?: number | undefined; readonly type: 'cardinal' }

/** The end of the words that lies at a place in pixels. */
type Anchor = 'end' | 'middle' | 'start'

type Placed = {
  /** The end of the words at a `position` in pixels. @default 'start' */
  readonly anchor?: Anchor | undefined
  readonly background?: boolean | { readonly opacity?: number | undefined } | undefined
  readonly dx?: number | undefined
  readonly dy?: number | undefined
  /** A name, or the pixels from the top left corner of the mark. The words stand on that point. */
  readonly position?: Position | readonly [x: number, y: number] | undefined
  readonly rotate?: number | undefined
}

/** `true` writes the value. Text is a template, such as `{name}: {value}`. */
export type Label = boolean | string | (Placed & { readonly text?: string | undefined })

type Common = {
  /** The axis of the values: `y` grows up, and `x` grows to the right. */
  readonly along?: 'x' | 'y' | undefined
  /** The name of an axis such as `y2`, or one name for each direction. */
  readonly axis?: string | readonly [string, string] | undefined
  /** Rows for this mark alone. */
  readonly data?: readonly Row[] | undefined
  readonly fill?: Fill | undefined
  /** A pattern for the values, such as `$,.2f`. */
  readonly format?: string | undefined
  /** Marks with a larger number lie above the others. @default 0 */
  readonly layer?: number | undefined
  /** The name in the legend and in the tooltip. */
  readonly name?: string | undefined
  readonly offset?: 'center' | 'percent' | 'sign' | 'wiggle' | 'zero' | undefined
  readonly x?: Channel | readonly string[] | undefined
  readonly x1?: Channel | undefined
  readonly x2?: Channel | undefined
  readonly y?: Channel | readonly string[] | undefined
  readonly y1?: Channel | undefined
  readonly y2?: Channel | undefined
}

/** A color in the syntax of CSS, or one for light pages and one for dark ones. */
export type Color = string | readonly [light: string, dark: string]

/** The paint of one shape. The keys have the meaning that they have in a mark. */
export type Style = {
  readonly dash?: readonly [number, number] | undefined
  readonly fill?: Color | undefined
  readonly fill_opacity?: number | undefined
  readonly opacity?: number | undefined
  readonly stroke?: Color | undefined
  readonly stroke_width?: number | undefined
}

/** Functions that replace the look of a mark. A chart file cannot hold them. */
type Custom<type extends Item['type']> = {
  /**
   * Returns the shape at one moment of a motion, or several shapes. `undefined` at the start keeps
   * the motion of the chart. It runs for each frame, so it must be fast.
   */
  readonly motion?:
    | ((moment: Moment<type>) => Moved<type> | readonly Moved<type>[] | undefined)
    | undefined
  /**
   * Returns SVG in place of the shape. Escape the text inside it. The shape has the color of the
   * mark when it has no fill. `null` keeps the shape of the chart.
   */
  readonly shape?: ((drawn: Drawn<type>) => string | null | undefined) | undefined
  /** Returns the paint of one shape. */
  readonly style?: ((drawn: Drawn<type>) => Style | undefined) | undefined
}

/** The paint of a mark, apart from its color. */
type Painted = {
  /** `true` takes the dashes of the theme. A pair holds a dash and the space after it. */
  readonly dash?: boolean | readonly [number, number] | undefined
  /** The ends of a line and of its dashes. */
  readonly ends?: 'flat' | 'round' | undefined
  readonly fill_opacity?: number | undefined
  readonly opacity?: number | undefined
  /** The color of the line around a shape. The line stays inside a bar. */
  readonly stroke?: Ink | undefined
  readonly stroke_width?: number | undefined
}

type Joined = {
  /** Joins the points on both sides of a missing value. */
  readonly connect?: boolean | undefined
  readonly curve?: Curve | undefined
  readonly label?: Label | undefined
  readonly points?: boolean | undefined
  readonly stack?: boolean | string | undefined
}

export type Area = Common &
  Custom<'dot' | 'path'> &
  Joined &
  Painted & { readonly line?: boolean | undefined }

/** A bar. With polar coordinates, its functions receive a slice, and `type` is `slice`. */
export type Bar = Common & Custom<'bar'> & Painted & {
  readonly background?: boolean | undefined
  readonly gap?: number | undefined
  /** A field that places bars beside each other. */
  readonly group?: string | undefined
  readonly label?: Label | RoundLabel | undefined
  readonly min_length?: number | undefined
  readonly radius?: number | undefined
  readonly size?: number | undefined
  readonly stack?: boolean | string | undefined
  readonly width?: number | undefined
}

export type Cell = Common & Custom<'cell'> & Painted & { readonly label?: Label | undefined }

export type Dot = Common & Custom<'dot'> & Painted & {
  readonly label?: Label | undefined
  readonly size?: Channel | undefined
  readonly size_range?: readonly [number, number] | undefined
  readonly symbol?:
    | 'circle'
    | 'cross'
    | 'diamond'
    | 'square'
    | 'star'
    | 'triangle'
    | 'wye'
    | undefined
}

export type Line = Common & Custom<'dot' | 'path'> & Joined & Painted

export type Rule = Common & Custom<'line'> & Painted & {
  /** The place of a rule on a name: the start, the middle, or the end of its band. */
  readonly align?: 'end' | 'middle' | 'start' | undefined
  readonly cap?: number | undefined
  readonly label?: Label | undefined
}

export type Text = Common &
  Placed & {
    readonly at?: 'each' | 'first' | 'last' | 'max' | 'min' | undefined
    readonly max_width?: number | undefined
    readonly text?: Channel | undefined
  }

/** The place of a label in a slice, in a ring, or in a stage. */
type RoundPosition = 'end' | 'inside' | 'inside_end' | 'inside_start' | 'outside' | Position

/** `true` writes the words of the mark. Text is a template, such as `{name} {percent}`. */
export type RoundLabel =
  | boolean
  | string
  | {
      /** The end of the words at a `position` in pixels. @default 'start' */
      readonly anchor?: Anchor | undefined
      readonly dx?: number | undefined
      readonly dy?: number | undefined
      /** The distance from the shape in pixels. */
      readonly offset?: number | undefined
      /** A funnel also takes the pixels from the top left corner of a stage. */
      readonly position?: RoundPosition | readonly [x: number, y: number] | undefined
      readonly text?: string | undefined
    }

/** The part of a circle that a mark fills. */
type Circle = {
  /** Shares of the plot, such as `[0.5, 1]`. Without it, the part fills the plot. */
  readonly center?: readonly [number, number] | undefined
  /** Degrees against the clock from the right. @default start - 360 */
  readonly end?: number | undefined
  /** The share of the radius that stays open. @default 0 */
  readonly inner?: number | undefined
  /** The share of the radius that the mark reaches. @default 1 */
  readonly outer?: number | undefined
  /** Degrees against the clock from the right. @default 90 */
  readonly start?: number | undefined
}

/** Turns the two axes of a chart into an angle and a radius. */
export type Coordinates = Circle & {
  /** The axis that runs around the circle. @default 'x' */
  readonly angle?: 'x' | 'y' | undefined
  /** The angle of the values on the radius. */
  readonly label_angle?: number | undefined
  readonly type: 'polar'
}

/** The keys of the marks that have no axes. */
type Free = Painted & {
  readonly fill?: Fill | undefined
  readonly format?: string | undefined
  readonly label?: RoundLabel | undefined
  readonly layer?: number | undefined
  /** The word for the values in the tooltip. */
  readonly name?: string | undefined
  /** The field with the names of the parts. */
  readonly names?: string | undefined
}

export type Arc = Omit<Circle, 'outer'> & Custom<'slice'> & Free & {
  readonly data?: readonly Row[] | undefined
  /** Degrees between two slices. Without it, the theme sets a gap in pixels. */
  readonly gap?: number | undefined
  /** The share of the radius, or a field with the share of each slice. @default 1 */
  readonly outer?: number | string | undefined
  /** The radius of the corners in pixels. */
  readonly radius?: number | undefined
  /** Whether the largest slice comes first. @default false */
  readonly sort?: boolean | undefined
  /** A field. */
  readonly value: string
  /** A field for the angle, when `value` sets another size. */
  readonly weight?: string | undefined
}

export type Needle = Circle & Custom<'needle'> & Free & {
  /** The values at the two ends. Without it, the needle uses the sum of the first pie. */
  readonly domain?: readonly [number, number] | undefined
  readonly value: number
}

export type Funnel = Custom<'stage'> & Free & {
  readonly data?: readonly Row[] | undefined
  /** Whether the first stage lies at the top or at the bottom. @default 'down' */
  readonly direction?: 'down' | 'up' | undefined
  /** The end of the last stage. @default 'flat' */
  readonly end?: 'flat' | 'point' | undefined
  readonly gap?: number | undefined
  readonly value: string
  /** The share of the plot that the widest stage fills. @default 1 */
  readonly width?: number | undefined
}

/** A node of a tree. The mark can name other fields for `name` and `value`. */
export type Node = {
  readonly children?: readonly Node[] | null | undefined
  readonly [field: string]: Value | readonly Node[]
}

export type Tree = Circle & Custom<'node' | 'slice'> & Free & {
  /** The ratio of sides that a treemap aims for. @default 1.5 */
  readonly aspect?: number | undefined
  readonly data?: Node | readonly Node[] | undefined
  /** The number of levels to show. */
  readonly depth?: number | undefined
  /** Whether a click opens a branch. @default false */
  readonly drill?: boolean | undefined
  readonly gap?: number | undefined
  /** Whether each branch has its name above its children. @default true */
  readonly header?: boolean | undefined
  /** @default 'treemap' */
  readonly layout?: 'sunburst' | 'treemap' | undefined
  /** The space inside a branch, or between two rings. */
  readonly padding?: number | undefined
  /** The open branch: the place of each branch on the way to it. */
  readonly root?: readonly number[] | undefined
  /** Whether the largest node comes first. @default true */
  readonly sort?: boolean | undefined
  /** A field. @default 'value' */
  readonly value?: string | undefined
}

/** Nodes with the links between them. A link names a node, or its place in the list. */
export type Network = { readonly links: readonly Row[]; readonly nodes: readonly Row[] }

export type Flow = Custom<'link' | 'node'> & Free & {
  /** Whether a node without a next one moves to the end. @default 'justify' */
  readonly align?: 'justify' | 'start' | undefined
  /** How far a link stays level, from 0 to 1. @default 0.5 */
  readonly curve?: number | undefined
  /** Rows with the links, or the nodes with their links. */
  readonly data?: Network | readonly Row[] | undefined
  readonly node_gap?: number | undefined
  readonly node_width?: number | undefined
  /** A field. @default 'source' */
  readonly source?: string | undefined
  /** A field. @default 'target' */
  readonly target?: string | undefined
  /** A field. @default 'value' */
  readonly value?: string | undefined
}

/** One layer of a chart. */
export type Mark =
  | (Arc & { readonly type: 'arc' })
  | (Area & { readonly type: 'area' })
  | (Bar & { readonly type: 'bar' })
  | (Cell & { readonly type: 'cell' })
  | (Dot & { readonly type: 'dot' })
  | (Flow & { readonly type: 'flow' })
  | (Funnel & { readonly type: 'funnel' })
  | (Line & { readonly type: 'line' })
  | (Needle & { readonly type: 'needle' })
  | (Rule & { readonly type: 'rule' })
  | (Text & { readonly type: 'text' })
  | (Tree & { readonly type: 'tree' })

type End = number | string | null | { readonly add?: number; readonly times?: number }

export type Axis = {
  readonly domain?: readonly [End, End] | undefined
  readonly every?: number | undefined
  readonly exponent?: number | undefined
  readonly format?: string | undefined
  readonly grid?: boolean | undefined
  readonly hidden?: boolean | undefined
  readonly inside?: boolean | undefined
  readonly labels?: 'all' | 'auto' | 'end' | 'even' | 'start' | 'start_end' | 'wrap' | undefined
  readonly min_gap?: number | undefined
  readonly padding?: number | readonly [number, number] | undefined
  readonly reverse?: boolean | undefined
  readonly rotate?: number | undefined
  readonly side?: 'bottom' | 'left' | 'right' | 'top' | undefined
  readonly size?: number | undefined
  readonly tick_step?: number | undefined
  readonly ticks?: number | readonly (number | string)[] | undefined
  readonly title?: string | { readonly rotate?: boolean; readonly text: string } | undefined
  readonly type?: 'auto' | 'category' | 'linear' | 'log' | 'power' | 'time' | undefined
  readonly zero?: boolean | undefined
}

export type Tooltip = {
  /** The row that is active from the start. */
  readonly active?: number | undefined
  /** The base axis with the positions, such as `x2`. A mark on another axis shows its row there. */
  readonly axis?: string | undefined
  /** The sign at the active position. The marks decide without it. */
  readonly cursor?: boolean | 'band' | 'cross' | 'rule' | undefined
  /** Whether the arrow keys move the active position. @default true */
  readonly keys?: boolean | undefined
  /** `shared` shows every value at a position, and `mark` shows the nearest one. */
  readonly mode?: 'mark' | 'shared' | undefined
  /** The pixels from the corner of the card. Without them, the tooltip follows the mark. */
  readonly place?: readonly [x: number, y: number] | undefined
  /** The order of the values at one position. Without it, the marks decide. */
  readonly order?: 'name' | 'value' | undefined
  /**
   * What answers a pointer: the nearest value in the whole card or in the plot, or a mark below the
   * pointer. @default 'card'
   */
  readonly target?: 'card' | 'mark' | 'plot' | undefined
  /** Whether a pointer opens the tooltip, or a click. @default 'hover' */
  readonly trigger?: 'click' | 'hover' | undefined
}

/** The names of the series beside the plot. */
export type Legend = {
  /** Whether a name makes the other series pale. A click keeps it. @default false */
  readonly focus?: boolean | undefined
  readonly side?: 'bottom' | 'left' | 'right' | 'top' | undefined
}

type Sides = {
  readonly bottom?: number | undefined
  readonly left?: number | undefined
  readonly right?: number | undefined
  readonly top?: number | undefined
}

/** One end of a range: a value of the axis, a name, or `null` for the end of the data. */
export type RangeEnd = Date | null | number | string

/** Two ends in any order. On a category axis, a number counts the names from 0. */
export type Range = readonly [RangeEnd, RangeEnd]

export type Ranges = { readonly x?: Range | undefined; readonly y?: Range | undefined }

/** What a reader can enlarge. */
export type Zoom = {
  /** The axes that zoom. Without it, the base axis zooms, or both axes of a scatter chart. */
  readonly axis?: 'x' | 'xy' | 'y' | undefined
  /** Whether a brush below the plot shows the range. @default false */
  readonly brush?: boolean | undefined
  /** The gestures. A list without one of them turns it off. @default all of them */
  readonly by?: readonly ('drag' | 'keys' | 'pinch' | 'wheel')[] | undefined
  /** What a drag of a mouse does. With Shift, it does the other one. @default 'select' */
  readonly drag?: 'pan' | 'select' | undefined
  /** The part that the chart shows first. */
  readonly range?: Range | Ranges | undefined
  /** Whether the value axes fit the visible rows. @default true */
  readonly refit?: boolean | undefined
  /** Whether a button shows all the data again, or the words of the button. @default true */
  readonly reset?: boolean | string | undefined
  /** Whether a range starts and ends at a row. @default false */
  readonly snap?: boolean | undefined
}

/** A link to other charts of the page. */
export type Sync = {
  /** The charts with the same name move together. */
  readonly group: string
  /** How a chart finds the position of another one. @default 'index' */
  readonly match?: 'index' | 'nearest' | 'value' | undefined
  /** The largest distance of a nearest position, in units of the axis. */
  readonly max_distance?: number | undefined
}

/** A chart: the same keys as a chart file. */
export type Chart = {
  readonly axes?: Readonly<Record<string, Axis>> | undefined
  /** Names in the order of the palette. A series with one of them has the color of its place. */
  readonly color_order?: readonly string[] | undefined
  /** Colors in place of the palette of the theme. */
  readonly colors?: readonly (Ink | string)[] | undefined
  /** An angle and a radius in place of straight axes. */
  readonly coordinates?: Coordinates | undefined
  /** Rows. A tree has a node here, and a flow can have its nodes and links. */
  readonly data?: Network | Node | readonly Node[] | readonly Row[] | undefined
  /**
   * Whether the HTML of a server says which mark each shape belongs to. The options `on` and
   * `onLegend` need it. A chart that the browser draws has it with one of these options.
   */
  readonly events?: boolean | undefined
  readonly height?: number | undefined
  readonly legend?: boolean | 'bottom' | 'left' | 'right' | 'top' | Legend | undefined
  readonly margin?: number | Sides | undefined
  readonly marks: readonly Mark[]
  readonly radius?: number | { readonly bar?: number; readonly card?: number } | undefined
  readonly subtitle?: string | undefined
  readonly sync?: string | Sync | undefined
  readonly summary?: 'average' | 'last' | 'total' | undefined
  /** An own look, in place of the default one. */
  readonly theme?: Theme | undefined
  readonly title?: string | undefined
  readonly tooltip?: boolean | Tooltip | undefined
  /** Pixels. Without a width, a chart fills its container. */
  readonly width?: number | undefined
  /** What a reader can enlarge. @default false */
  readonly zoom?: boolean | Zoom | undefined
}

export function arc<const options extends Arc>(options: options) {
  return { ...options, type: 'arc' } as const
}

export function area<const options extends Area>(options: options) {
  return { ...options, type: 'area' } as const
}

export function bar<const options extends Bar>(options: options) {
  return { ...options, type: 'bar' } as const
}

export function cell<const options extends Cell>(options: options) {
  return { ...options, type: 'cell' } as const
}

export function dot<const options extends Dot>(options: options) {
  return { ...options, type: 'dot' } as const
}

export function flow<const options extends Flow>(options: options) {
  return { ...options, type: 'flow' } as const
}

export function funnel<const options extends Funnel>(options: options) {
  return { ...options, type: 'funnel' } as const
}

export function line<const options extends Line>(options: options) {
  return { ...options, type: 'line' } as const
}

export function needle<const options extends Needle>(options: options) {
  return { ...options, type: 'needle' } as const
}

export function rule<const options extends Rule>(options: options) {
  return { ...options, type: 'rule' } as const
}

export function text<const options extends Text>(options: options) {
  return { ...options, type: 'text' } as const
}

export function tree<const options extends Tree>(options: options) {
  return { ...options, type: 'tree' } as const
}

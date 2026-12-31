/** @module The types of a chart. They name each other, so they share one file. */
import type { Curve, Point } from '../curve.js'
import type { Format } from './numbers.js'

/** A value of the data. A missing value is `null` or `undefined`. Only `time` reads a `Date`. */
export type Value = Date | boolean | number | string | null | undefined

export type Row = Readonly<Record<string, Value>>

/**
 * A color on light and on dark pages, as `#rrggbb`. A pale color has two more digits for a page,
 * and the same opacities as numbers for a picture.
 */
export type Paint = readonly [
  light: string,
  dark: string,
  lightOpacity?: number,
  darkOpacity?: number,
]

/** The attributes of an element. A paint becomes a color, its opacity, and a class for the dark. */
export type Attributes = Record<string, Paint | number | string | undefined>

/** An element of the picture, with its text or with the elements inside it. */
export type Shape = [
  name: string,
  attributes: Attributes,
  content?: string | readonly Shape[] | undefined,
  /** The letters of a text, for the parts that measure it. */
  type?: Type | undefined,
  /** The values that it shows, when it is no `shape` of an entry: a line, a point, or a label. */
  entries?: readonly Entry[],
]

/** Returns the width of a letter in thousandths of the size of its text. */
export type Letters = (code: number) => number

/** A kind of text: its size, the height of its line, and what differs from regular text. */
export type Type = readonly [
  size: number,
  line: number,
  letters?: Letters | undefined,
  style?: Attributes | undefined,
  /** Changes the case of a title or of a name in the legend. */
  toCase?: ((text: string) => string) | undefined,
]

export type Rect = readonly [
  x: number,
  y: number,
  width: number,
  height: number,
]

/** Returns the outline of a point around a place. */
export type Symbol = (
  x: number,
  y: number,
  diameter: number,
  style: Attributes,
) => Shape

/** Two lengths of a dash and of the space after it, or `null` for a solid line. */
export type Dash = readonly [on: number, off: number] | null

export type Sizes = {
  readonly area?: { readonly fade?: number; readonly opacity?: number }
  /** The labels and the titles of the axes. */
  readonly axis?: Type
  readonly bar?: {
    readonly edge?: number
    readonly groupGap?: number
    readonly groupShare?: number
    readonly maxWidth?: number
    readonly opacity?: number
    readonly radius?: number
    readonly share?: number
    readonly stackGap?: number
  }
  readonly caption?: Type
  readonly card?: { readonly edge?: number; readonly radius?: number }
  readonly cell?: { readonly gap?: number }
  readonly dot?: {
    readonly edge?: number
    readonly hollow?: boolean
    readonly size?: number
  }
  readonly grid?: { readonly dash?: Dash; readonly width?: number }
  /** What a tooltip does to the marks: two shares from 0 to 1, and the width of its line. */
  readonly hover?: {
    readonly dim?: number
    readonly line?: number
    readonly veil?: number
  }
  /** The values beside the marks, and the words beside a rule. */
  readonly label?: Type
  readonly legend?: Type
  readonly line?: { readonly width?: number }
  /** The times to settle in seconds. */
  readonly motion?: {
    readonly enter?: number
    readonly fade?: number
    readonly key?: number
    readonly pointer?: number
    readonly update?: number
  }
  /** The pattern of each color in the palette. */
  readonly patterns?: readonly (Texture | undefined)[] | undefined
  readonly rule?: { readonly dash?: Dash; readonly width?: number }
  readonly space?: {
    readonly header?: number
    /** The space before the first point of a line, and after the last one. */
    readonly inset?: number
    /** The space beside the labels of an axis. */
    readonly label?: number
    readonly legend?: number
    readonly padding?: number
    /** The height of one name beside level bars. */
    readonly row?: number
    readonly swatch?: number
  }
  readonly summary?: Type
  readonly title?: Type
  readonly tooltip?: {
    readonly background?: Paint
    readonly edge?: number
    readonly highlight?: Paint
    /** The corners. Without them, the tooltip has the ones of the card. */
    readonly radius?: number
    /** The strength of the shadow, from 0 to 1. */
    readonly shadow?: number
  }
  readonly tooltipText?: Type
  readonly tooltipTitle?: Type
}

/** The colors of the items of a mark, from the smallest number to the largest one. */
export type Shades = {
  readonly ends: readonly [least: number, most: number]
  /** The field with the numbers. It names the series. */
  readonly field: string
  /** Returns the color at a share of the scale, from 0 to 1. */
  readonly paint: (scene: Scene, paint: Paint, share: number) => Paint
  /** Returns the share of a row, or nothing for a row without a number. */
  readonly shareOf: (row: Row) => number | undefined
}

/** Colors each item by its number, such as `colorScale('calls')`. */
export type ColorScale = (rows: readonly Row[]) => Shades

/**
 * Finds the diameter of each dot in pixels, such as `sizeScale('votes')`. It also names the number
 * behind the diameter for a tooltip.
 */
export type SizeScale = (items: readonly Entry[]) => (item: Entry) => number

/**
 * Returns the `fill` of a shape in a color. `opacity` is the one of the mark. `place` holds the
 * points of a line, and a texture that cannot draw a line returns nothing for them. In the legend,
 * it is `sample`.
 */
export type Texture = (
  scene: Scene,
  paint: Paint,
  opacity: number,
  place?: 'sample' | readonly (readonly [x: number, y: number])[],
) => string | undefined

/**
 * Paints the shapes of a mark. `look` makes one, and a theme can bring one for every mark. Each
 * mark has its default look in its own module.
 */
export type Look = {
  /** Returns the attributes of an area. `isStacked` states that another area lies on it. */
  readonly area: (
    scene: Scene,
    series: number,
    isStacked: boolean,
  ) => Attributes
  /** Draws bars, and gives each entry its box and its shape. */
  readonly bars: (scene: Scene, source: Source) => void
  /** Returns the color inside a shape, or inside the sample of its series in the legend. */
  readonly body: (
    scene: Scene,
    series: number,
    place?: 'sample',
  ) => Paint | string
  /** Returns the attributes of a point. */
  readonly dot: (scene: Scene, paint: Paint, diameter: number) => Attributes
  /** Returns the attributes of the line around a shape. */
  readonly edge: (scene: Scene, series: number) => Attributes | undefined
  /** Whether one solid color fills the shapes of a series. */
  readonly isFlat: (scene: Scene, series: number) => boolean
  /** Whether the author set the line around a shape. A cell has none without it. */
  readonly isOutlined: boolean
  /** Whether the author turned the dash of a rule off. */
  readonly isSolid: boolean
  /** Returns a pale form of a color, or the strength that the author chose for the inside. */
  readonly pale: (paint: Paint, strength: number) => Paint
  /** Returns the attributes of a line with its points, or of the edge of an area. */
  readonly line: (
    scene: Scene,
    paint: Paint,
    points?: readonly (readonly [x: number, y: number])[],
  ) => Attributes
  /** Changes the color, the width, and the dash of a rule. */
  readonly rule: (
    scene: Scene,
    paint: Paint,
    width: number,
    dash: Dash | undefined,
  ) => Attributes
  /** Returns the box of a series in the legend. */
  readonly sample: (scene: Scene, series: number, box: Rect) => Shape
  /** Returns the attributes of the point of a series in the legend. */
  readonly symbol: (scene: Scene, paint: Paint, diameter: number) => Attributes
}

/**
 * What every part of a chart reads. The sizes have their home in the part that uses them, and the
 * function `theme` replaces them.
 */
export type Theme = {
  readonly background: Paint
  /** The line at zero. */
  readonly baseline: Paint
  readonly font: string
  /** Draws the card of an own theme, with its corners and its line. */
  readonly drawCard?: (scene: Scene) => void
  /** Places the header and the axes with the sizes of an own theme. */
  readonly frame?: Frame
  readonly grid: Paint
  /** Changes the letters of the header. */
  readonly inCase?: (
    heading: Heading,
    sizes: Pick<Sizes, 'caption' | 'title'>,
  ) => Heading
  /** The strongest text. */
  readonly label: Paint
  /** The fonts of the numbers in a tooltip. Without them, it has the ones of its text. */
  readonly numbers?: string | undefined
  /** Paints the marks without a paint of their own. */
  readonly look?: Look
  /** Text that steps back, such as the labels of an axis. */
  readonly quiet: Paint
  readonly series: readonly Paint[]
  /** The sizes of an own theme. */
  readonly sizes?: Sizes
}

/** Two fields with the ends of a value, such as `range('low', 'high')`. */
export type Range = {
  /** Returns what differs from an entry with one value, and tells the axis about it. */
  readonly read: (row: Row, values: Track, scene: Scene) => Partial<Entry>
  /** Returns the name of the series. */
  readonly toString: () => string
}

/** One value of a bar, a line, or an area, or one item of a cell mark or of a dot mark. */
export type Entry = {
  /** The position on the base axis. */
  readonly at: number
  /** The place of the value in pixels. A point of a line has no width and no height. */
  box?: Rect
  /** The place of its point in the picture, from 1, on a line of a radar. */
  dot?: number
  /** The first end of a range that a line does not draw. */
  first?: number
  /** The end of the last part of the stack, or 0. */
  from: number
  /** The field, or both fields of a range. */
  readonly field: string
  /** The place of a part, of a node, or of a link in its data, from 0. It can have no row. */
  readonly index?: number
  /** The color of words inside its shape. Without it, the words have a line around them. */
  ink?: Paint | undefined
  /** The names of the fields that place an item, and of the one that sets its size. */
  fields?: readonly [x: string, y: string, size?: string]
  /** The names of its line and of its row. A motion sets them. */
  id?: readonly [line: string, row: string]
  /** Whether two fields hold its ends. */
  readonly isRange?: boolean
  /** The kind of an item. A bar, a line, and an area have none. */
  readonly kind?: 'cell' | 'dot'
  /** The number of its mark, from 1. A stack sets it. */
  mark?: number
  /** The middle of an item on both axes, in units of the data. */
  readonly place?: readonly [x: number, y: number]
  readonly row: Row
  readonly series: number
  /** The place of its shape in the picture, from 1. A line has one shape for all of its values. */
  shape?: number
  /** The place of the value between the smallest and the largest one, from 0 to 1. */
  share?: number | undefined
  /** The number behind the diameter of a dot. */
  size?: number
  /** Its part of a ring in pixels. */
  slice?: Slice
  /** The place of a bar beside others. */
  slot?: number
  /** The name of the stack of an area. The slot names the one of a bar. */
  stack?: string | undefined
  to: number
  readonly value: number
}

/** One value that a tooltip shows. */
export type Reading = {
  /** The box of its shape in pixels. A value without a box is a point. */
  readonly box?: Rect | undefined
  /** The place of the line that its point moves along, from 1. A point of 0 stands still. */
  readonly line?: number | undefined
  /** The word for the value. Without it, the series names it. */
  readonly name?: string | undefined
  /** The place of its row in the data, from 0. */
  readonly row: number
  /** The place of its series in the scene. */
  readonly series?: number | undefined
  /** The place of its shape in the picture, from 1. */
  readonly shape?: number | undefined
  /** The value as a text. */
  readonly text: string
  readonly value: number
  /** The place of the value in pixels. */
  readonly x: number
  readonly y: number
}

/** A position that a reader can choose. */
export type Stop = {
  /** The position on the base axis, in units of the data. */
  readonly at: number
  /** The number of its values. */
  readonly count?: number | undefined
  /** Whether its values have a sum. */
  readonly hasTotal?: boolean | undefined
  /** Returns the values, and the words above them. A chart can have thousands of stops. */
  readonly read: () => {
    readonly readings: readonly Reading[]
    readonly title: string
    /** The sum of a stack. */
    readonly total?: string | undefined
  }
  /** The box and the shape of a position with one mark. */
  readonly box?: Rect | undefined
  readonly shape?: number | undefined
  readonly x: number
  readonly y: number
}

/** How a reader points at a chart without straight axes. */
export type Round = {
  /** What counts: the nearest angle, the nearest radius, or the shape below the pointer. */
  readonly aim: 'angle' | 'radius' | 'shape'
  /** The center and the radius of the circle. The radius is 0 without a circle. */
  readonly center: readonly [x: number, y: number, radius: number]
  /** Whether the last stop meets the first one. */
  readonly isChain?: boolean | undefined
  /** Whether a line from the center shows the position, as in a radar. */
  readonly hasRule?: boolean | undefined
  /** Whether the other shapes become pale. */
  readonly hasVeil?: boolean | undefined
  /** Whether a position holds several values. */
  readonly isShared?: boolean | undefined
  /** The number of stops in each ring of a chart with several pies, from the last ring on. */
  readonly rings?: readonly number[] | undefined
  readonly stops: readonly Stop[]
}

/** The part of a circle that a mark fills. */
export type Circle = {
  /** Two shares of the plot, such as `[0.5, 1]`. Without it, the part fills the plot. */
  readonly center?: readonly [x: number, y: number] | undefined
  /** Degrees against the clock from the right. @default a whole circle after `start` */
  readonly end?: number | undefined
  /** The hole, as a share of the radius. @default 0 */
  readonly inner?: number | undefined
  /** The rim, as a share of the radius. @default 1 */
  readonly outer?: number | undefined
  /** @default 90 */
  readonly start?: number | undefined
}

/** A part of a ring in pixels. */
export type Slice = {
  readonly center: Point
  readonly end: number
  readonly inner: number
  readonly outer: number
  readonly start: number
  /** Writes the outline of a slice with the same gap and the same corners. A motion calls it. */
  readonly write?: ((slice: Slice) => string) | undefined
}

/** How values become places on a circle. */
export type Wheel = Slice & {
  readonly angle: Track
  /** The axes that name bars. A line alone starts at the first end of an open circle. */
  readonly bars: ReadonlySet<Track>
  readonly radius: Track
}

/** One part of a whole. */
export type Part = {
  /** Its row of the data. */
  readonly cells?: Row
  readonly name: string
  /** Its place in the data, from 0. */
  readonly row: number
  readonly series: number
  /** Its share of the whole, from 0 to 1. */
  readonly share: number
  readonly value: number
}

/** A part with the place of its middle, and with its shape. */
export type Item = Part & {
  readonly at: Point
  readonly shape?: number | undefined
}

/** The items of one mark, for a reader who points at them. */
export type Group = {
  readonly format?: Format | undefined
  /** Whether the items have a share of a whole. */
  readonly hasShare?: boolean | undefined
  readonly items: readonly Item[]
  /** The word for their values. */
  readonly name: string
}

/** A node on its way to a shape. */
export type Node = {
  readonly children: Node[]
  readonly depth: number
  /** The words that decide its color, when a field does. */
  readonly group: string
  readonly name: string
  readonly parent: Node | undefined
  /** Its place among its siblings. */
  readonly place: number
  /** Its place in the order of the data, from 0. */
  readonly row: number
  /** Its object in the data. */
  readonly cells: Row
  readonly series: number
  /** Its value, or the sum of its children. */
  value: number
}

/** Remembers the open branch, and writes the way to it above the marks. */
export type Drill = {
  /** The names above the marks, with the branches that they open. */
  doors: (readonly [box: Rect, node: Node])[]
  readonly draw: (scene: Scene, open: Node) => void
  /** The nodes with a shape, in the order of their drawing. */
  nodes: readonly Node[]
  /** The open branch, as a place in each list. */
  root: readonly number[]
}

/** What the round marks of one chart share. */
export type Disc = {
  /** Returns the space of a circle, without the labels around it. */
  area?: (plot: Rect) => Rect
  /** The center and the largest radius of the circles. */
  center?: readonly [x: number, y: number, radius: number]
  /** The circle of the first mark with one. */
  circle?: Circle
  /** The open branch of a tree. */
  drill?: Drill
  /** The first slice of the first pie. */
  first?: Slice | undefined
  /** The formats of the marks on polar axes. A mark without one has the format of its axis. */
  readonly formats: Map<Source, Format>
  groups: readonly Group[]
  /** The height of each mark, for the width of the plot. */
  heights: ((width: number) => number)[]
  /** Whether the last item meets the first one. */
  isChain?: boolean
  /** Whether the other shapes stay as they are while one is active, as in a treemap. */
  isPlain?: boolean
  /** Whether the first pie has a hole with space for the key number. */
  isOpen?: boolean
  /** Whether a reader points at one value, and not at each one of an angle or of a radius. */
  isSingle?: boolean | undefined
  /** Whether a pie has no labels, so that a legend names its slices. */
  isUnnamed?: boolean
  /** Lines below every mark. */
  readonly lines: Shape[]
  /** The width of the words beside a circle. */
  side?: number
  /** The sum of the first pie with values. */
  total?: number
  /** The axes that name bars, in a chart with polar axes. */
  bars?: Set<Track>
  /** The polar axes in pixels. */
  wheel?: Wheel
  /** The parts that the key number counts. */
  whole?: Source
}

/** The two axes of a mark, and its values. */
export type Source = [
  base: Track,
  values: Track,
  entries: readonly Entry[],
  /** Every position, when some of them have no value. */
  positions?: readonly number[] | undefined,
  /** Every entry of a mark that joins its gaps in a stack. A later mark can fill one of them. */
  gaps?: readonly Entry[] | undefined,
  /** The rows that the mark reads. */
  data?: readonly Row[],
  /** Every entry of a line or of an area, also the ones without a value or outside a range. */
  every?: readonly Entry[],
] & {
  /** Returns the runs of a line or of an area, after every mark. */
  runsOf?: () => Groups
}

/** The runs of each series. A gap in the data ends a run. */
export type Groups = ReadonlyMap<number, Runs>
export type Runs = readonly (readonly Entry[])[]

/** The runs that a range shows, the runs whose points can have a mark, and the curve. */
export type Shown = readonly [shown: Runs, all: Runs, curve: Curve]

/** Two ends in units of an axis. An infinite one reaches the edge of the plot. */
export type Pair = readonly [from: number, to: number]

/** The values of a rule, a text, a dot, or a cell on its two axes. */
export type Spot = readonly [
  across: Track,
  down: Track,
  x: Pair,
  y: Pair,
  isCell: boolean,
]

/** What a chart that zooms shows. */
export type Zoom = {
  readonly axes: readonly Zoomed[]
  /** The place of the brush. */
  brush?: Rect
  /** The ends that fit the visible rows, by the name of each axis. */
  readonly goals: Readonly<Record<string, Pair>>
}

/** An axis that a reader can enlarge. A name has its place as its value. */
export type Zoomed = {
  /** The first and the last value. */
  readonly full: Pair
  /** The shortest range. */
  readonly least: number
  readonly name: string
  /** The part that the chart shows. */
  readonly range: Pair
  readonly track: Track
}

export type Series = {
  /** The shape of its dots. The legend repeats it. */
  readonly dot?: Symbol | undefined
  fill: Paint
  /** The place in the palette that the chart keeps for the name. */
  hue?: number
  /** The paint of its first mark. The legend repeats it. */
  readonly look?: Look | undefined
  readonly name: string
  /** A wide sample in the legend, such as the one of `ramp`. It writes its own texts. */
  sample?: {
    readonly draw: (x: number, middle: number, name: string) => readonly Shape[]
    /** The width of the sample, and then the one of each text beside it. */
    readonly widths: readonly [sample: number, ...texts: number[]]
  }
  /** Its colors. The function `ramp` shows them in the legend. */
  scale?: Shades | undefined
  /** Draws the sample in the legend. Without it, the legend shows a box. */
  symbol?: Symbol
}

/** The parts of a chart that share a stack at one position, in the order of the marks. */
export type Pile = readonly Entry[]

/** How a stack adds up. */
export type Offset = {
  /** Whether each stack fills the whole axis, with shares from 0 to 1. */
  readonly isPercent?: boolean
  /** Whether values below zero grow down. */
  readonly isSigned?: boolean
  /**
   * Returns the distance that each pile moves. The piles of one stack are in the order of their
   * positions, and `tops` holds their ends.
   */
  readonly move?: (
    piles: readonly Pile[],
    tops: readonly number[],
  ) => readonly number[]
}

export type Axis = {
  /** The two ends. Without one of them, the end follows the data. */
  domain?: readonly [low: number | null, high: number | null] | undefined
  /** Writes the values, such as `number('$,.2f')`. */
  format?: Format | undefined
  /** The options that the function `axes` adds. */
  readonly extra?: Extra
  readonly grid?: boolean | undefined
  readonly hidden?: boolean | undefined
  /** How the axis reads its values. Without it, the mark decides. */
  readonly scale?: Scale | undefined
  /** The number of steps that the axis aims for. @default 3 */
  ticks?: number | undefined
}

/** The options of an axis that only this frame reads. The function `axes` takes them. */
export type Extra = {
  /** Places the labels in another way, such as `labels({ keep: 'even' })`. */
  readonly labels?: Labels | undefined
  /** The space before the first value and after the last one, in pixels. */
  readonly padding?: number | readonly [first: number, last: number] | undefined
  /** Turns the axis around. */
  readonly reverse?: boolean | undefined
  /** The side of the plot. A second axis takes the side opposite to the first one. */
  readonly side?: Side | undefined
  /** The space beside the plot in pixels. Without it, the labels and the title decide. */
  readonly size?: number | undefined
  /** The words beside the axis, such as `axisTitle('Revenue')`. */
  readonly title?: Title | undefined
}

/** Returns the range of an axis, before its ends take round values. */
export type Ends = (
  scene: Scene,
  track: Track,
) => readonly [least: number, most: number]

/** How an axis reads its values, and where it writes them. */
export type Scale = {
  /** Decides the ends of the axis, and its labels. */
  readonly fit: (track: Track, scene: Scene) => void
  /** Whether the axis names its positions. Names read down, and numbers grow up. */
  readonly isBand?: boolean
  /** The length of an axis without data. @default 1 */
  readonly unit?: number
  /** Returns the labels of other values than the ones that `fit` chose. */
  readonly label?: (track: Track, values: readonly number[]) => Track['labels']
  /** Returns the words for a position. */
  readonly name: (track: Track, at: number) => string
  /** The scale that this one checks or changes. */
  readonly origin?: Scale
  /** Returns the position of a cell, or `undefined` for a cell without one. */
  readonly read: (track: Track, cell: unknown) => number | undefined
}

/** The options of an axis, and what the marks and the scale add to them. */
export type Track = Omit<Axis, 'scale'> & {
  /** The space of one position, in units of the axis. @default 1 */
  band?: number
  /** The positions of cells between the names. Each one takes the space of a bar. */
  cells?: readonly number[]
  /** Moves a value to a space where the axis is straight. A scale can replace it. */
  bend: (value: number) => number
  /** The smallest distance of two positions in units of the data, when `band` differs from it. */
  gap?: number
  /**
   * Cuts the box of a bar at the edges of the plot, and returns whether nothing is left. Only an
   * axis that shows a part of its values has it. The function `zoom` sets it.
   */
  cut?: ((entry: Entry) => boolean) | undefined
  /** Positions that decide the ticks as all of them do. A gesture sets them. */
  few?: readonly number[]
  /** Returns the range before the ends take round values. Without it, the range is the bars. */
  ends?: Ends | undefined
  /** The places of the marks, from 0, that need no zero: lines, and values with two ends. */
  free?: Set<number>
  hi: number
  /** Moves the two ends away from the edges of the plot. */
  inset?: ((track: Track) => void) | undefined
  /** Whether whole numbers on the axis look like years. */
  isYears?: boolean
  /** The labels with their values. */
  labels: (readonly [text: string, at: number])[]
  lo: number
  /** The place of each name, in the order of the first use. */
  readonly names: Map<string, number>
  /**
   * The space before the first position and after the last one, in pixels. A line needs it for its
   * width. Bars have space of their own, so they set it to 0.
   */
  pad?: number
  /** Values of marks without an entry, such as a rule. The range of the axis holds them. */
  points?: number[]
  /** The pixels of the two ends. */
  range: readonly [from: number, to: number]
  readonly scale: Scale
  /** Returns the range of an axis with shares from 0 to 1. A stack of the whole axis sets it. */
  share?: (
    least: number,
    most: number,
  ) => readonly [least: number, most: number]
  /** The names of the bars beside each other. */
  readonly slots: Map<string, number>
  /** Moves a value back from the space of `bend`. Only a scale that bends its values sets it. */
  straighten?: (value: number) => number
  /** The distance between two bars in pixels. */
  step?: number
  /** The axis before a range changed it. Its labels keep their space. */
  whole?: Track | undefined
}

/** A side of the plot. */
export type Side = 'bottom' | 'left' | 'right' | 'top'

/** The space on each side of the plot in pixels. */
export type Sides = Record<Side, number>

export type Scene = {
  readonly axes?: Readonly<Record<string, Axis | undefined>> | undefined
  /** What the scene comes from. */
  readonly chart: Heading
  readonly data: readonly Row[]
  /** What the marks without straight axes share. */
  disc?: Disc
  /** The space of the legend below the axis. */
  below: number
  /**
   * Returns the place in `stage.positions` that a pointer means. Without it, the nearest position
   * on the base axis answers.
   */
  find?: (
    stage: { readonly positions: readonly number[]; readonly scene: Scene },
    x: number,
    y: number,
  ) => number
  /** The space of the axes below the plot. Only the frame of `axes` sets it. */
  foot?: number
  frame: Frame
  /** The opacity of the box behind a text. */
  boxes?: Map<Shape, number>
  /** Space below the plot for the labels of bars that hang down. */
  hang: number
  /** Pixels. It has the height that the chart asks for, or the frame decides. */
  height: number
  /** The number of rules, dots, and other marks without a value for each position. */
  itemCount?: number
  /** The words for a chart without lines and bars, such as `with 4 items`. */
  items?: string
  /** The words for the marks in the description, with a capital. */
  kind?: string
  /** Take the place of the motion for some of the marks. The function `moved` adds one. */
  drives?: ((start: unknown) => void)[]
  /** The end of each stack, by its slot, its position, and its sign. */
  readonly lasts: Map<string, Entry>
  /** Whether the values grow to the right. The function `level` sets it. */
  readonly isLevel?: boolean | undefined
  /** Returns the axes in the order of their first use. The function `level` sets it. */
  readonly order?:
    | ((scene: Scene) => readonly (readonly [string, Track])[])
    | undefined
  /** Paints the marks without a paint of their own. The theme sets it. */
  look?: Look | undefined
  /** The box of each name in the legend, in the order of the series. */
  named?: readonly Rect[]
  /** The space that fixes the plot. The function `axes` takes it. */
  readonly margin?: Sides | undefined
  readonly marks: readonly unknown[]
  /** Measures the labels of the bars again, when a later mark changed their stacks. */
  measures?: (() => void)[]
  /** The place of each series, by its color and its name. */
  readonly names: Map<string, number>
  /**
   * Space on the card outside the axes, such as a legend on the right. `least` is the smallest
   * height that it needs. Only the frame of `axes` reads it.
   */
  outside?: Sides & { readonly least?: number }
  /** The labels that leave when they would cover another text. */
  optional?: Set<Shape>
  /** How the stack of each mark adds up, by the number of the mark. `stack` is a shared one. */
  offsets?: Map<number, Offset & { readonly stack?: string | undefined }>
  /** The area of the marks. */
  plot: Rect
  /** The frame of polar axes. It keeps its place beside a mark that brings another one. */
  readonly polar?: Frame | undefined
  /** Changes what a key of the slider does. */
  press?: (event: KeyboardEvent) => void
  /** Space past the bars for their labels. Only the frame of `axes` reads it. */
  room?: { left: number; right: number }
  /** The stops of a chart without straight axes. Its frame sets them. */
  round?: Round | undefined
  readonly series: Series[]
  /** Runs after every mark. `runLate` adds a step. */
  settle?: () => void
  readonly shapes: Shape[]
  /** The values of each mark. */
  readonly sources: Source[]
  /** The values of the marks without a value for each position. */
  spots?: Spot[]
  readonly texts: Shape[]
  readonly theme: Theme
  /** One sentence for a reader who does not see the chart. */
  title: string
  /** The axes in the order of their first use, by their name. */
  readonly tracks: Record<string, Track>
  /**
   * Returns what a range shows of the runs. `place` gives the entries of a run their boxes, and
   * `hasLabels` states that each entry needs one.
   */
  trim?: (
    source: Source,
    all: Runs,
    curve: Curve,
    place: (run: readonly Entry[]) => void,
    hasLabels: boolean,
  ) => Shown
  readonly width: number
  /** Returns the area that shows a path with these attributes, in place of the plot. */
  window?: (style: Attributes) => Rect
  /** Writes the gradients and the patterns of a picture. `addServer` sets it. */
  writeServers?: (
    scene: Scene,
    open: (shape: Shape) => string,
    body: string,
  ) => readonly [servers: string, body: string]
  /** What a reader can enlarge. The function `zoom` sets it. */
  zoom?: Zoom
}

/** Adds a line of text above the plot. */
export type Push = (text: string | undefined, type: Type, fill: Paint) => void

/**
 * Returns a function that adds the key number of a chart, and returns its caption. A chart without
 * a value has no key number.
 */
export type Summary = (scene: Scene) => ((push: Push) => string) | undefined

/**
 * Reserves space for the names of the series. It returns a function that adds
 * them to the scene. `top` is the space of the header.
 */
export type Legend = (scene: Scene) => ((top: number) => void) | void

/** What lies around the marks. A frame places it. */
export type Heading = {
  /** Names the series, such as `legend()`. */
  readonly legend?: Legend | undefined
  readonly subtitle?: string | undefined
  /** The key number above the plot, such as `total`. */
  readonly summary?: Summary | undefined
  readonly title?: string | undefined
}

/**
 * Decides the height, the area of the marks, and the pixels of the axes. It returns a function that
 * draws the card, the gridlines, and the labels. The usual one is `upright`.
 */
export type Frame = (scene: Scene, heading: Heading) => () => void

/** One axis with its place. */
export type Seat = {
  readonly extra: Extra
  readonly isLevel: boolean
  /** Whether the axis measures values. Its labels then stay exactly at their numbers. */
  readonly isExact: boolean
  /** Whether it is the first such axis, or an upright one. It has a grid then. */
  readonly isFirst?: boolean
  readonly name: string
  /** The distance from the plot to this axis. */
  offset: number
  readonly side: Side
  /** The space that the axis takes. */
  space: number
  readonly track: Track
}

/** Places and draws the labels of an axis. */
export type Labels = (
  scene: Scene,
  seat: Seat,
) => {
  readonly draw: () => void
  /** Returns the space past the left and the right side that turned labels need. */
  readonly reach?: () => readonly [left: number, right: number]
  /** Returns the space beside the plot. `width` is the one of the plot. */
  readonly space: (width: number) => number
}

/** Places and draws the title of an axis. */
export type Title = {
  (
    scene: Scene,
    seat: Seat,
  ): {
    readonly draw: () => void
    readonly space: number
    /** The space above the plot. */
    readonly top?: number
  }
  /** The words of the title. A tooltip names the values of a dot with them. */
  readonly text?: string
}

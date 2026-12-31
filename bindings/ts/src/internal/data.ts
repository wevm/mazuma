/** @module The data beside a drawn chart. `src/abi/page.blood` writes it. */

/** A color in the light and in the dark. */
export type Ink = readonly [light: string, dark: string]

/** One value. A negative `shape` is the line that the point moves along, and 0 is none. */
export type Reading = readonly [
  series: number,
  text: string,
  value: number,
  row: number,
  x: number,
  y: number,
  shape: number,
  name?: string,
]

/** A position that a reader can choose. */
export type Stop = readonly [
  x: number,
  y: number,
  title: string,
  total: string,
  readings: readonly Reading[],
]

/** An axis in use. It turns a value into a pixel of the drawing. */
export type Axis = {
  readonly domain: readonly [number, number]
  /** The exponent of a power axis. */
  readonly exponent?: number
  readonly name: string
  /** The names of a category axis. The place of a name is its value. */
  readonly names?: readonly string[]
  readonly range: readonly [number, number]
  readonly ticks: readonly number[]
  /** A time axis holds milliseconds since 1970. */
  readonly type: 'category' | 'linear' | 'log' | 'power' | 'time'
}

/** The way through a tree: the place of each open branch among its siblings. */
type Route = readonly number[]

type Box = readonly [x: number, y: number, width: number, height: number]

/** How a pointer finds a stop in a chart without straight axes. */
export type Round = {
  /** What counts: the shape below the pointer, the nearest angle, or the nearest radius. */
  readonly aim: 'angle' | 'radius' | 'shape'
  /** The branch that each stop opens. It is empty for a leaf. */
  readonly branches?: readonly Route[]
  /** Whether the stops follow each other in a row, and the last one meets the first one. */
  readonly chain: 0 | 1
  /** The center and the radius of the circle. The radius is 0 without a circle. */
  readonly center: readonly [x: number, y: number, radius: number]
  /** The names above the marks. A click on one of them returns to its branch. */
  readonly doors?: readonly (readonly [box: Box, way: Route])[]
  /** The place of the tree among the marks. */
  readonly mark?: number
  /** The number of stops in each ring of a chart with several pies, from the last ring on. */
  readonly rings?: readonly number[]
}

/** The group of a chart. `at` holds the position of each stop on the base axis. */
export type Sync = {
  readonly at: readonly number[]
  /** The largest distance of a nearest position. */
  readonly distance?: number
  readonly group: string
  readonly match: 'index' | 'nearest' | 'value'
}

/** What differs from a tooltip that follows a pointer. `src/page/react.blood` writes it. */
export type Reach = {
  /** Whether a click opens the tooltip. */
  readonly click: 0 | 1
  /** Whether the arrow keys move it. */
  readonly keys: 0 | 1
  /** The corner of the tooltip in pixels of the drawing. */
  readonly place?: readonly [x: number, y: number]
  readonly target: 'card' | 'mark' | 'plot'
}

/**
 * A run of shapes: the place of the first one, their number, the mark, the series, and the row of
 * the first one. The next shape shows the next row. -1 stands for none.
 */
export type Run = readonly [
  place: number,
  count: number,
  mark: number,
  series: number,
  row: number,
]

/** What a reader can enlarge. `src/page/zoom.blood` writes it. */
export type Zoom = {
  /** The place of an axis in `axes`, its full range, the visible one, and the shortest one. */
  readonly axes: readonly (readonly [
    at: number,
    first: number,
    last: number,
    from: number,
    to: number,
    least: number,
  ])[]
  /** The box of the brush, the width of a handle, and the place of its first shape. */
  readonly brush?: readonly [
    x: number,
    y: number,
    width: number,
    height: number,
    handle: number,
    shape: number,
  ]
  /** The gestures: 1 for a drag, 2 for the keys, 4 for a pinch, and 8 for a wheel. */
  readonly by: number
  /** The place of each axis that fits the visible rows, and its last ends. */
  readonly goals: readonly (readonly [at: number, low: number, high: number])[]
  /** Whether a drag moves the range, and does not select one. */
  readonly pan: 0 | 1
  /** The words of the button that shows all the data. They are empty without the button. */
  readonly reset: string
  /** Whether a range starts and ends at a row. */
  readonly snap: 0 | 1
}

export type Data = {
  /** The row that is active from the start. */
  readonly active?: number
  readonly axes: readonly Axis[]
  readonly band: number
  readonly cursor: 'band' | 'cross' | 'none' | 'rule'
  readonly fluid: 0 | 1
  /** Whether a name in the legend makes the other series pale. */
  readonly focus?: 0 | 1
  /** Texts above the plot. A negative place always steps aside for the tooltip. */
  readonly head: readonly number[]
  /** The place of each series in the palette, when the chart has `color_order`. */
  readonly hues?: readonly number[]
  readonly label: string
  /** Whether the stops follow each other from left to right. */
  readonly level: 0 | 1
  /** Whether the chart has a part that loads later. */
  readonly more?: 1
  /** Seconds that the parts take to follow a pointer, and to follow a key. */
  readonly motion: readonly [point: number, key: number]
  /** The place of each name in the legend, after its series. */
  readonly names?: readonly (readonly [
    series: number,
    x: number,
    y: number,
    width: number,
    height: number,
  ])[]
  readonly panel: 0 | 1
  /** What each shape shows. Only a chart with events or a legend that responds has them. */
  readonly parts?: readonly Run[]
  readonly plot: readonly [x: number, y: number, width: number, height: number]
  readonly reach?: Reach
  readonly round?: Round
  readonly series: readonly (readonly [name: string, outline: string, ink: Ink])[]
  readonly shared: 0 | 1
  readonly size: readonly [width: number, height: number]
  readonly stops: readonly Stop[]
  readonly sync?: Sync
  /** Whether the other marks step back while one is active. */
  readonly veil: 0 | 1
  readonly zoom?: Zoom
}

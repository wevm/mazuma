/**
 * @module What the marks without straight axes share: a frame, their parts, and
 * their words.
 */
import type * as Axis from '../Axis.js'
import type * as Chart from '../Chart.js'
import type * as Drill from '../Drill.js'
import type * as Format from '../Format.js'
import type * as Label from '../Label.js'
import type * as Look from '../Look.js'
import type * as Scene from '../Scene.js'
import type * as Theme from '../Theme.js'
import { formatOf, haloOf, typeOf } from './beside.js'
import type { Circle, Slice } from './circle.js'
import { sizesOf } from './frame.js'
import { placeHeader } from './header.js'
import * as Numbers from './numbers.js'
import type { Point } from './path.js'
import { placesOf } from './places.js'
import { entriesOf, runLate } from './scene.js'
import * as Text from './text.js'
import * as Track from './track.js'
import type { Wheel } from './wheel.js'

/** One part of a whole. */
export type Part = {
  /** Its row of the data. */
  readonly cells?: Chart.Row | undefined
  /** The words of its label. */
  readonly name: string
  /** Its place in the data, from 0. */
  readonly row: number
  /** The place of its series in the scene. */
  readonly series: number
  /** Its share of the whole, from 0 to 1. */
  readonly share: number
  /** Its number in the data. */
  readonly value: number
}

/** A part with the place of its middle, and with its shape. */
export type Item = Part & {
  /** The middle of its shape in pixels. */
  readonly at: Point
  /** The place of its shape in the picture, from 1. */
  readonly shape?: number | undefined
}

/** The items of one mark, for a reader who points at them. */
export type Group = {
  /** Writes their values. */
  readonly format?: Format.Format | undefined
  /** Whether the items have a share of a whole. */
  readonly hasShare?: boolean | undefined
  /** The items in the order of a reader who uses the keys. */
  readonly items: readonly Item[]
  /** The word for their values. */
  readonly name: string
}

/** What the round marks of one chart share. */
export type Disc = {
  /** Returns the space of a circle, without the labels around it. */
  area?: ((plot: Scene.Rect) => Scene.Rect) | undefined
  /** The center and the largest radius of the circles. */
  center?: readonly [x: number, y: number, radius: number] | undefined
  /** The circle of the first mark with one. */
  circle?: Circle | undefined
  /** The open branch of a tree. */
  drill?: Drill.Drill | undefined
  /** The first slice of the first pie. */
  first?: Slice | undefined
  /**
   * The formats of the marks on polar axes. A mark without one has the format
   * of its axis.
   */
  readonly formats: Map<Scene.Source, Format.Format>
  /** The items of each mark, in the order of the keys. */
  groups: readonly Group[]
  /** The height of each mark, for the width of the plot. */
  heights: ((width: number) => number)[]
  /** Whether the last item meets the first one. */
  isChain?: boolean | undefined
  /**
   * Whether the other shapes stay as they are while one is active, as in a
   * treemap.
   */
  isPlain?: boolean | undefined
  /** Whether the first pie has a hole with space for the key number. */
  isOpen?: boolean | undefined
  /**
   * Whether a reader points at one value, and not at each one of an angle or of
   * a radius.
   */
  isSingle?: boolean | undefined
  /** Whether a pie has no labels, so that a legend names its slices. */
  isUnnamed?: boolean | undefined
  /** Lines below every mark. */
  readonly lines: Scene.Shape[]
  /** The width of the words beside a circle. */
  side?: number | undefined
  /** The sum of the first pie with values. */
  total?: number | undefined
  /** The axes that name bars, in a chart with polar axes. */
  bars?: Set<Axis.Track> | undefined
  /** The polar axes in pixels. */
  wheel?: Wheel | undefined
  /** The parts that the key number counts. */
  whole?: Scene.Source | undefined
}

/** The options of every round mark. */
export type Options = {
  /** Rows for this mark alone. @default the data of the chart */
  readonly data?: readonly Chart.Row[] | undefined
  /**
   * A field that gives each of its values a color, or one color. Without it,
   * the mark takes the colors of the theme.
   */
  readonly fill?: Theme.Paint | string | undefined
  /**
   * Writes the values, such as `Format.number('$,')`. Without it, they have up
   * to two decimals.
   */
  readonly format?: Format.Format | undefined
  /**
   * The paint apart from the color, such as `Look.create({ opacity: 0.5 })`.
   * Without it, the theme decides.
   */
  readonly look?: Look.Look | undefined
  /**
   * The word for the values, and for a series without a field. Without it, the
   * mark has a word of its own.
   */
  readonly name?: string | undefined
}

/** The options of a mark with one part for each row. */
export type Rows = Options & {
  /** The field with the names. Without it, a part has its number. */
  readonly names?: string | undefined
  /** The field with the numbers. A part takes no number below zero. */
  readonly value: string
}

/**
 * Returns what the round marks of a chart share. The first mark brings the
 * frame.
 */
export function open(scene: Scene.Scene): Disc {
  scene.frame = scene.polar ?? frame
  scene.kind ??= 'Chart'
  return (scene.disc ??= {
    formats: new Map(),
    groups: [],
    heights: [() => 80],
    lines: [],
  })
}

/** Finds the space for the marks below the header and beside the legend. */
export function frame(scene: Scene.Scene, heading: Chart.Heading): () => void {
  const { margin, sources, theme, width } = scene
  const { heights, lines, whole } = open(scene)
  const sizes = sizesOf(scene)
  const { caption, header, padding: pad, title } = sizes
  if (whole) sources.push(whole)
  const plain = { ...heading, summary: sources[0] && heading.summary }
  const words = theme.inCase?.(plain, sizes) ?? plain
  const top = placeHeader(scene, words, pad, header, title, caption)
  const legend = heading.legend?.(scene)
  const { least = 0, left = 0, right = 0, top: above = 0 } = scene.outside ?? {}
  const [x, y, low] = [pad + left, top + above, pad + scene.below]
  const across = width - x - (pad + right)
  const natural = y + low + Math.max(...heights.map((height) => height(across)))
  scene.height ??= Math.min(Math.max(natural, least && top + least), 4096)
  // A chart without enough space has an empty plot.
  scene.plot = (margin
    ? [
        margin.left,
        margin.top,
        width - margin.left - margin.right,
        scene.height - margin.top - margin.bottom,
      ]
    : [x, y, across, scene.height - y - low]
  ).map((side) => Math.max(side, 0)) as unknown as Scene.Rect
  legend?.(top)
  runLate(scene, () => {
    scene.shapes.splice(1, 0, ...lines)
    // Polar axes have an answer of their own.
    if (!scene.round) answer(scene)
  })
  return () => {
    if (theme.drawCard) return theme.drawCard(scene)
    const { height } = scene
    scene.shapes.push([
      'rect',
      { x: 0, y: 0, width, height, rx: 0, fill: theme.background },
    ])
  }
}

/** Returns the place of a series, and adds it when it is new. */
export function seriesOf(
  scene: Scene.Scene,
  options: Options,
  name: string,
  isField: boolean,
  mark: number,
): number {
  const {
    names,
    series,
    theme: { label, series: palette },
  } = scene
  const { data, fill, look, name: own } = options
  const color = typeof fill === 'object' ? fill : undefined
  // Marks with rows of their own do not share a series, unless it has a name.
  const owner = data && own === undefined ? mark : ''
  const place = Track.place(
    names,
    isField ? ` ${name}` : `${color ?? ''}\n${owner}\n${name}`,
  )
  series[place] ??= {
    fill: color ?? palette[place % palette.length] ?? label,
    look,
    name,
  }
  return place
}

/**
 * Reads one part for each row. A field in `fill` colors them. Without a `fill`,
 * `isSplit` gives each name a color of its own. `shareOf` returns the share of
 * a row.
 */
export function partsOf(
  scene: Scene.Scene,
  options: Rows,
  isSplit: boolean,
  mark: number,
  shareOf: (cells: Chart.Row) => number,
): readonly Part[] {
  const { data = scene.data, fill, names, value } = options
  return data.map((cells, row) => {
    const name = names === undefined ? `${row + 1}` : Numbers.text(cells[names])
    const own = typeof fill === 'string' ? Numbers.text(cells[fill]) : name
    const isField = typeof fill === 'string' || (isSplit && !fill)
    const word = isField ? own : (options.name ?? value)
    return {
      cells,
      name,
      row,
      series: seriesOf(scene, options, word, isField, mark),
      share: shareOf(cells),
      value: numberOf(cells, value),
    }
  })
}

/** Returns the size of a part. An empty cell has none. */
export function numberOf(cells: Chart.Row, field: string): number {
  return Number(cells[field] ?? 0)
}

/**
 * Names the chart after its first mark with parts, and lets the key number
 * count them. A flow has no sum, because its amounts pass several nodes.
 */
export function describe(
  scene: Scene.Scene,
  kind: string,
  parts: readonly Pick<Part, 'name' | 'value'>[],
  options: Options,
  hasSum = true,
): void {
  const { format = Numbers.plain } = options
  const [first] = parts
  const isFirst = scene.kind === 'Chart'
  if (isFirst) scene.kind = kind
  if (!first) return
  const { name, value } = parts.reduce((most, part) =>
    part.value > most.value ? part : most,
  )
  if (isFirst)
    scene.items = `with ${parts.length} parts, the largest is ${name} with ${format(value)}`
  if (hasSum)
    open(scene).whole ??= [
      baseOf(parts),
      { format } as Axis.Track,
      parts.map(({ value }, at) => ({ at, value }) as Scene.Entry),
    ]
}

/** Returns the plot without the space of the labels around a circle. */
export function areaOf(scene: Scene.Scene): Scene.Rect {
  const { disc, plot } = scene
  return disc?.area?.(plot) ?? plot
}

/** Returns the attributes of a line of the grid. */
export function gridPen(scene: Scene.Scene): Scene.Attributes {
  const {
    theme: { grid, sizes },
  } = scene
  const { dash, width = 1 } = sizes?.grid ?? {}
  return {
    'stroke-width': width,
    'stroke-dasharray': dash?.map(Numbers.px).join(' '),
    stroke: grid,
  }
}

/**
 * Returns a shape in the color of a series, or nothing for a shape without an
 * outline.
 */
export function paint(
  scene: Scene.Scene,
  options: Options,
  series: number,
  d: string,
): Scene.Shape | undefined {
  const { look = scene.look } = options
  if (!d) return undefined
  const pen = look?.edge(scene, series)
  const fill = look?.body(scene, series) ?? scene.series[series]?.fill
  return ['path', { d, ...pen, fill }]
}

/**
 * Adds the shape of an item with the value behind it, and returns the item with
 * its place. `mark` counts the marks from 1. `more` holds the box or the slice
 * of the shape.
 */
export function show(
  scene: Scene.Scene,
  mark: number,
  item: Item,
  shape: Scene.Shape | undefined,
  more?: Partial<Scene.Entry>,
): Item {
  if (!shape) return item
  const {
    at: [x, y],
    cells = {},
    name,
    row,
    series,
    share,
    value,
  } = item
  shape[4] = [
    {
      at: row,
      box: [x, y, 0, 0],
      field: name,
      from: 0,
      index: row,
      mark: mark - 1,
      row: cells,
      series,
      share,
      to: value,
      value,
      ...more,
    },
  ]
  return { ...item, shape: scene.shapes.push(shape) }
}

/** Tells which value the texts after a place show. */
export function claim(scene: Scene.Scene, item: Item, from: number): void {
  const { shapes, texts } = scene
  const { shape } = item
  const entries = shape && shapes[shape - 1]?.[4]
  if (entries) for (const text of texts.slice(from)) text[4] = entries
}

/** Returns a share as a percentage. A small part is still a part. */
export function percentOf(share: number): string {
  return share > 0 && share < 0.005 ? '<1%' : Numbers.fixed(share * 100, 0, '%')
}

/** A line of a label. */
export type Line = {
  /** Whether the line steps back, such as the name below a number. */
  readonly isQuiet?: boolean | undefined
  /** The words of the line. */
  readonly text: string
  /** The size and the weight of its letters. */
  readonly type: Theme.Type
}

/** Returns the words that the function of a label writes for a part. */
export function wordsOf(
  scene: Scene.Scene,
  part: Part,
  options: Options,
  write: (words: Label.Words) => string,
): string {
  const { cells = {}, name, share, value } = part
  return write({
    category: name,
    entry: { share } as Scene.Entry,
    format: options.format ?? formatOf({ scale: {} } as Axis.Track),
    name,
    places: placesOf(value),
    row: cells,
    scene,
    value,
  })
}

/** Returns the words of a label, or a number above the name of its part. */
export function linesOf(
  scene: Scene.Scene,
  part: Part,
  number: string,
  options: Options,
  write: ((words: Label.Words) => string) | undefined,
): readonly Line[] {
  const { name } = part
  const type = typeOf(scene)
  if (write) return [{ text: wordsOf(scene, part, options, write), type }]
  const below = { isQuiet: true, text: name, type: sizesOf(scene).axis }
  return [{ text: number, type }, ...(name ? [below] : [])]
}

/** Returns the width of the widest line. */
export function widthOf(lines: readonly Line[]): number {
  return lines.reduce(
    (most, { text, type }) => Math.max(most, Text.width(text, type)),
    0,
  )
}

/** Returns the height of all lines. */
export function heightOf(lines: readonly Line[]): number {
  return lines.reduce((sum, { type: [, line] }) => sum + line, 0)
}

/**
 * Adds lines of text around a middle height, and returns their shapes. `style`
 * paints words on a mark.
 */
export function writeLines(
  scene: Scene.Scene,
  lines: readonly Line[],
  x: number,
  middle: number,
  anchor: string | undefined,
  style?: Scene.Attributes,
  item?: Item,
): readonly Scene.Shape[] {
  const from = scene.texts.length
  let y = middle - heightOf(lines) / 2
  for (const { isQuiet, text, type } of lines) {
    const [size, line, , , toCase] = type
    const quiet = {
      style: 'font-variant-numeric: tabular-nums',
      fill: scene.theme.quiet,
    }
    const tone = style ?? (isQuiet ? quiet : haloOf(scene))
    const words = toCase?.(text) ?? text
    if (text)
      Text.write(scene, words, x, y + line / 2 + size * 0.35, type, {
        'text-anchor': anchor,
        ...tone,
      })
    y += line
  }
  if (item) claim(scene, item, from)
  return scene.texts.slice(from)
}

/** Lets a reader point at the items of every mark. */
function answer(scene: Scene.Scene): void {
  const { series, sources, theme } = scene
  const { center = [0, 0, 0], groups, isChain, isPlain, lines } = open(scene)
  const base = baseOf(groups.flatMap(({ items }) => items))
  const stops: Scene.Stop[] = []
  /** Adds the stops of a mark, and returns its values for the plain tooltip. */
  const add = (group: Group): Scene.Source => {
    const { format = Numbers.plain, hasShare, items, name } = group
    const own = series.push({ fill: theme.label, name }) - 1
    const entries = items.map((item): Scene.Entry => {
      const { name: title, row, series, share, value } = item
      const [x, y] = item.at
      const at = stops.length
      // The lines of the chart come before the shapes of the marks.
      const shape = item.shape && item.shape + lines.length
      const place = { row, series, x, y }
      const read = () => {
        const text = percentOf(share)
        return {
          readings: [
            { ...place, name, shape, text: format(value), value },
            ...(hasShare
              ? [{ ...place, name: 'Share', text, value: share }]
              : []),
          ],
          title,
        }
      }
      stops.push({ at, read, x, y })
      return {
        at,
        box: [x, y, 0, 0],
        field: name,
        from: 0,
        row: {},
        series: own,
        shape,
        to: value,
        value,
      }
    })
    return [base, { format } as Axis.Track, entries]
  }
  // A chart without a value still has a source.
  const all = [...groups, { items: [], name: '' }]
  sources.splice(0, sources.length, ...all.map(add))
  const rings = groups.map(({ items }) => items.length).filter(Boolean)
  scene.round = {
    aim: 'shape',
    center,
    hasVeil: !isPlain,
    isChain,
    rings: isChain && rings[1] ? rings : undefined,
    stops,
  }
  // The plain panel then stays on the right, because an item has no place on an
  // axis.
  Object.assign(scene, { find, isLevel: true })
}

/**
 * Returns the item below a pointer, or the nearest one. The last shape lies on
 * top.
 */
function find(stage: Chart.Stage, x: number, y: number): number {
  const { root, scene } = stage
  const picture = root.lastChild as SVGSVGElement
  const point = Object.assign(picture.createSVGPoint(), { x, y })
  const all = entriesOf(scene)
  const below = all.findLastIndex(({ shape }) => {
    if (!shape) return false
    const element = picture.children[shape] as SVGGeometryElement
    const isLine = element.getAttribute('fill') === 'none'
    return isLine
      ? element.isPointInStroke(point)
      : element.isPointInFill(point)
  })
  if (below >= 0) return below
  // Each item has a box, and its middle counts.
  const distances = all.map(({ box: [left, top] = [0, 0, 0, 0] }) =>
    Math.hypot(left - x, top - y),
  )
  return distances.reduce(
    (near, far, i) => (far < (distances[near] ?? Infinity) ? i : near),
    0,
  )
}

/** Returns an axis that names items by their place. */
function baseOf(items: readonly { readonly name: string }[]) {
  return {
    scale: { name: (_: unknown, at: number) => items[at]?.name ?? '' },
  } as Axis.Track
}

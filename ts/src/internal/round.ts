/** @module What the marks without straight axes share: a frame, their parts, and their words. */
import type { Stage } from '../chart.js'
import type { Words } from '../label.js'
import { formatOf, haloOf, typeOf } from './beside.js'
import { sizesOf } from './frame.js'
import { placeHeader } from './header.js'
import * as Numbers from './numbers.js'
import { placesOf } from './places.js'
import { runLate } from './scene.js'
import * as Text from './text.js'
import * as Track from './track.js'
import type {
  Attributes,
  Disc,
  Entry,
  Heading,
  Group,
  Item,
  Look,
  Paint,
  Part,
  Rect,
  Row,
  Scene,
  Shape,
  Source,
  Stop,
} from './types.js'

export type { Item, Part }

/** The options of every round mark. */
export type Options = {
  /** Rows for this mark alone. */
  readonly data?: readonly Row[] | undefined
  /** A field that gives each of its values a color, or one color. */
  readonly fill?: Paint | string | undefined
  /** Writes the values, such as `number('$,')`. */
  readonly format?: Numbers.Format | undefined
  /** The paint apart from the color, such as `look({ opacity: 0.5 })`. */
  readonly look?: Look | undefined
  /** The word for the values, and for a series without a field. */
  readonly name?: string | undefined
}

/** The options of a mark with one part for each row. */
export type Rows = Options & {
  /** The field with the names. Without it, a part has its number. */
  readonly names?: string | undefined
  /** The field with the numbers. A part takes no number below zero. */
  readonly value: string
}

/** Returns what the round marks of a chart share. The first mark brings the frame. */
export function open(scene: Scene): Disc {
  const disc = scene.disc ?? {
    formats: new Map(),
    groups: [],
    heights: [() => 80],
    lines: [],
  }
  scene.kind ??= 'Chart'
  return Object.assign(scene, { disc, frame: scene.polar ?? frame }).disc
}

/** Finds the space for the marks below the header and beside the legend. */
export function frame(scene: Scene, heading: Heading): () => void {
  const { disc, margin, sources, theme, width } = scene
  const { heights, lines, whole } = disc!
  const sizes = sizesOf(scene)
  const { caption, header, padding: pad, title } = sizes
  if (whole) sources.push(whole)
  const plain = { ...heading, summary: sources[0] && heading.summary }
  const words = theme.inCase?.(plain, sizes) ?? plain
  const top = placeHeader(scene, words, pad, header, title, caption)
  const legend = heading.legend?.(scene)
  const { least = 0, left, right, top: above } = { ...none, ...scene.outside }
  const [x, y, low] = [pad + left, top + above, pad + scene.below]
  const across = width - x - (pad + right)
  const natural = y + low + Math.max(...heights.map((height) => height(across)))
  scene.height ??= Math.min(Math.max(natural, least && top + least), 4096)
  const plot = margin
    ? [
        margin.left,
        margin.top,
        width - margin.left - margin.right,
        scene.height - margin.top - margin.bottom,
      ]
    : [x, y, across, scene.height - y - low]
  // A chart without enough space has an empty plot.
  scene.plot = plot.map((side) => Math.max(side, 0)) as unknown as Rect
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

const none = { left: 0, right: 0, top: 0 }

/** Lets a reader point at the items of every mark. */
function answer(scene: Scene): void {
  const { disc, series, sources, theme } = scene
  const { center = [0, 0, 0], groups, isChain, isPlain, lines } = disc!
  const base = baseOf(groups.flatMap(({ items }) => items))
  const stops: Stop[] = []
  /** Adds the stops of a mark, and returns its values for the plain tooltip. */
  const add = ({
    format = Numbers.plain,
    hasShare,
    items,
    name,
  }: Group): Source => {
    const own = series.push({ fill: theme.label, name }) - 1
    const entries = items.map((item): Entry => {
      const {
        at: [x, y],
        name: title,
        row,
        series,
        share,
        value,
      } = item
      const shape = item.shape && item.shape + lines.length
      const place = { row, series, x, y }
      const read = () => ({
        readings: [
          { ...place, name, shape, text: format(value), value },
          ...(hasShare
            ? [
                {
                  ...place,
                  name: 'Share',
                  text: percentOf(share),
                  value: share,
                },
              ]
            : []),
        ],
        title,
      })
      const at = stops.push({ at: stops.length, read, x, y }) - 1
      const entry = {
        at,
        box: [x, y, 0, 0] as const,
        field: name,
        from: 0,
        row: {},
        series: own,
      }
      return { ...entry, ...(shape && { shape }), to: value, value }
    })
    return [base, { format } as Track.Track, entries]
  }
  // A chart without a value still has a source.
  sources.splice(
    0,
    sources.length,
    ...[...groups, { items: [], name: '' }].map(add),
  )
  const rings = groups.map(({ items }) => items.length).filter(Boolean)
  scene.round = {
    aim: 'shape',
    center,
    hasVeil: !isPlain,
    isChain,
    rings: isChain && rings[1] ? rings : undefined,
    stops,
  }
  // The plain panel then stays on the right, because an item has no place on an axis.
  Object.assign(scene, { find, isLevel: true })
}

/** Returns the item below a pointer, or the nearest one. The last shape lies on top. */
function find(stage: Stage, x: number, y: number): number {
  const { root, scene } = stage
  const picture = root.lastChild as SVGSVGElement
  const point = Object.assign(picture.createSVGPoint(), { x, y })
  const all = scene.sources.flatMap(([, , entries]) => entries)
  for (let i = all.length; i--;) {
    const shape = picture.children[all[i]!.shape ?? 0] as SVGGeometryElement
    if (!all[i]!.shape) continue
    const isLine = shape.getAttribute('fill') === 'none'
    if (isLine ? shape.isPointInStroke(point) : shape.isPointInFill(point))
      return i
  }
  const far = ({ box }: Entry) => Math.hypot(box![0] - x, box![1] - y)
  return all.reduce(
    (near, entry, i) => (far(entry) < far(all[near]!) ? i : near),
    0,
  )
}

/** Returns the place of a series, and adds it when it is new. */
export function seriesOf(
  scene: Scene,
  options: Options,
  name: string,
  isField: boolean,
  mark: number,
): number {
  const {
    names,
    series,
    theme: { series: palette },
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
    fill: color ?? palette[place % palette.length]!,
    look,
    name,
  }
  return place
}

/**
 * Reads one part for each row. A field in `fill` colors them. Without a `fill`, `isSplit` gives
 * each name a color of its own. `shareOf` returns the share of a row.
 */
export function partsOf(
  scene: Scene,
  options: Rows,
  isSplit: boolean,
  mark: number,
  shareOf: (cells: Row) => number,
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
export function numberOf(cells: Row, field: string): number {
  return Number(cells[field] ?? 0)
}

/**
 * Names the chart after its first mark with parts, and lets the key number count them. A flow has
 * no sum, because its amounts pass several nodes.
 */
export function describe(
  scene: Scene,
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
    scene.disc!.whole ??= [
      baseOf(parts),
      { format } as Track.Track,
      parts.map(entryOf),
    ]
}

/** Returns an axis that names items by their place. */
function baseOf(items: readonly { readonly name: string }[]) {
  return {
    scale: { name: (_: unknown, at: number) => items[at]!.name },
  } as Track.Track
}

function entryOf(item: { readonly value: number }, at: number) {
  const { value } = item
  return { at, value } as Entry
}

/** Returns the plot without the space of the labels around a circle. */
export function areaOf(scene: Scene): Rect {
  const { disc, plot } = scene
  return disc!.area?.(plot) ?? plot
}

/** Returns the attributes of a line of the grid. */
export function gridPen(scene: Scene): Attributes {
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

/** Returns a shape in the color of a series, or nothing for a shape without an outline. */
export function paint(
  scene: Scene,
  options: Options,
  series: number,
  d: string,
): Shape | undefined {
  const { look = scene.look } = options
  if (!d) return undefined
  const pen = look?.edge(scene, series)
  const fill = look?.body(scene, series) ?? scene.series[series]!.fill
  return ['path', { d, ...pen, fill }]
}

/**
 * Adds the shape of an item with the value behind it, and returns the item with its place. `mark`
 * counts the marks from 1. `more` holds the box or the slice of the shape.
 */
export function show(
  scene: Scene,
  mark: number,
  item: Item,
  shape: Shape | undefined,
  more?: Partial<Entry>,
): Item {
  const { shapes } = scene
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
  return { ...item, shape: shapes.push(shape) }
}

/** Tells which value the texts after a place show. */
export function claim(scene: Scene, item: Item, from: number): void {
  const { shapes, texts } = scene
  const { shape } = item
  const entries = shape && shapes[shape - 1]![4]
  if (entries) for (const text of texts.slice(from)) text[4] = entries
}

/** Returns a share as a percentage. A small part is still a part. */
export function percentOf(share: number): string {
  return share > 0 && share < 0.005 ? '<1%' : Numbers.fixed(share * 100, 0, '%')
}

/** A line of a label. */
export type Line = {
  /** Whether the line steps back, such as the name below a number. */
  readonly isQuiet?: boolean
  readonly text: string
  readonly type: Text.Type
}

/** Returns the words of a label, or a number above the name of its part. */
export function linesOf(
  scene: Scene,
  part: Part,
  number: string,
  options: Options,
  write: ((words: Words) => string) | undefined,
): readonly Line[] {
  const { cells = {}, name, share, value } = part
  const type = typeOf(scene)
  if (write) {
    const entry = { share } as Entry
    const format = options.format ?? formatOf({ scale: {} } as Track.Track)
    const places = placesOf(value)
    const words = {
      category: name,
      entry,
      format,
      name,
      places,
      row: cells,
      scene,
      value,
    }
    return [{ text: write(words), type }]
  }
  const below = { isQuiet: true, text: name, type: sizesOf(scene).axis }
  return [{ text: number, type }, ...(name ? [below] : [])]
}

export function widthOf(lines: readonly Line[]): number {
  return lines.reduce(
    (most, { text, type }) => Math.max(most, Text.width(text, type)),
    0,
  )
}

export function heightOf(lines: readonly Line[]): number {
  return lines.reduce((sum, { type: [, line] }) => sum + line, 0)
}

/** Adds lines of text around a middle height. `style` paints words on a mark. */
export function writeLines(
  scene: Scene,
  lines: readonly Line[],
  x: number,
  middle: number,
  anchor: string | undefined,
  style?: Attributes,
  item?: Item,
): void {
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
}

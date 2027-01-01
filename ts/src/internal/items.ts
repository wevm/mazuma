/**
 * @module The items of cells and of dots: their series, their values, and their
 * colors.
 */
import type * as Axis from '../Axis.js'
import type * as Chart from '../Chart.js'
import type * as Fill from '../Fill.js'
import type * as Label from '../Label.js'
import type * as Look from '../Look.js'
import type * as Marker from '../Marker.js'
import type * as Scene from '../Scene.js'
import type * as Theme from '../Theme.js'
import * as Numbers from './numbers.js'
import { runLate } from './scene.js'
import * as Spots from './spots.js'
import * as Track from './track.js'

/** The options of cells and of dots. */
export type Options = Spots.Lists & {
  /**
   * A field that makes one series of each of its values, or a color.
   * `Fill.scale('calls')` colors each item by its number. Without it, each
   * field has a color of the theme.
   */
  readonly fill?: Fill.Scale | Theme.Paint | string | undefined
  /**
   * Whether `y` holds the values. Without it, the direction of the chart
   * decides.
   */
  readonly isUpright?: boolean | undefined
  /**
   * Writes words at each item, such as `Label.create()`. Without it, an item
   * has none.
   */
  readonly label?: Label.Label | undefined
  /**
   * The paint apart from the color, such as `Look.create({ opacity: 0.5 })`.
   * Without it, the theme decides.
   */
  readonly look?: Look.Look | undefined
  /**
   * The name of the series of one field. Without it, the field names the
   * series.
   */
  readonly name?: string | undefined
}

/**
 * An item with its place on both axes. Its series is -1 when it has the color
 * of the theme.
 */
export type Item = Scene.Entry & { readonly spot: Spots.Spot }

/**
 * Reads the items of a mark. `paint` then finds their colors, after the legend
 * has set them. `dot` is the shape of a dot, and a cell has none.
 */
export function read(
  scene: Scene.Scene,
  options: Options,
  dot?: Marker.Marker,
): read.ReturnType {
  const { data = scene.data, fill, isUpright = !scene.isLevel, label } = options
  const { series: all } = scene
  // The base axis has names, and the fields of a cell name the other axis too.
  const [other] = [options[scene.isLevel ? 'x' : 'y']].flat()
  const named = !dot && nameOf(other) !== undefined ? 'xy' : undefined
  const [spots, across, down, isFixed] = Spots.readLists(
    scene,
    options,
    named,
    !dot,
  )
  const [base, values] = isUpright ? [across, down] : [down, across]
  const list = [options[isUpright ? 'y' : 'x']].flat()
  const scale = typeof fill === 'function' ? fill(data) : undefined
  const seriesOf = seriesFinder(scene, options, list.length > 1, scale, dot)
  // A mark at a fixed place explains the data, so it has the color of the text.
  const isPlain = isFixed && !fill
  const fields = [fieldOf(options, 'x'), fieldOf(options, 'y')] as const
  const mark = scene.sources.length
  const items = spots.map(([spot, step]): Item => {
    const { row, x, y } = spot
    const field = nameOf(list[step])
    const share = scale?.shareOf(row)
    const hasSeries = !isPlain && (!scale || share !== undefined)
    const place = [middleOf(across, x), middleOf(down, y)] as const
    // The color of a cell is its value, and a dot has the one on its axis.
    const [end] = isUpright ? y : x
    const measured = values.scale.isBand ? undefined : end
    const cell = scale && !dot ? row[scale.field] : measured
    const value = Number.isFinite(cell) ? (cell as number) : NaN
    return {
      at: place[isUpright ? 0 : 1],
      field: field ?? '',
      fields,
      from: 0,
      kind: dot ? 'dot' : 'cell',
      mark,
      place,
      row,
      series: hasSeries ? seriesOf(row, field) : -1,
      share,
      spot,
      to: value,
      value,
    }
  })
  const source: Scene.Source = [base, values, items]
  if (!isFixed) runLate(scene, () => show(scene, source, isUpright, data, mark))
  return {
    across,
    base,
    down,
    isFixed,
    items,
    paint({ series, share }, preset) {
      const own = all[series]?.fill ?? preset
      return scale && share !== undefined ? scale.paint(scene, own, share) : own
    },
    writeLabels: label?.(scene, source, dot ? 'top' : 'center'),
  }
}

export declare namespace read {
  type ReturnType = {
    readonly across: Axis.Track
    /** The axis with the positions: `across` or `down`. */
    readonly base: Axis.Track
    readonly down: Axis.Track
    /** Whether every place is a constant. */
    readonly isFixed: boolean
    readonly items: readonly Item[]
    /**
     * Returns the color of an item. `preset` is the one of an item without a
     * series.
     */
    readonly paint: (item: Item, preset: Theme.Paint) => Theme.Paint
    readonly writeLabels:
      | ((entries?: readonly Scene.Entry[]) => void)
      | undefined
  }
}

/**
 * Returns a function that finds the series of an item, and adds the series when
 * it is new. `hasFields` states that each field of a list makes one.
 */
function seriesFinder(
  scene: Scene.Scene,
  options: Options,
  hasFields: boolean,
  scale: Fill.Shades | undefined,
  dot: Marker.Marker | undefined,
) {
  const {
    names,
    series: all,
    theme: { label, series: palette },
  } = scene
  const { data, fill, look, name: own } = options
  const color = typeof fill === 'object' ? fill : undefined
  const isSplit = typeof fill === 'string'
  // Rows of its own keep a mark without a name apart from the others.
  const owner =
    isSplit || (own !== undefined && !hasFields) || !data || `-${names.size}`
  return (row: Chart.Row, field: string | undefined): number => {
    const title = hasFields ? (field ?? own) : (own ?? field)
    const usual = scale?.field ?? title ?? (dot ? 'dot' : 'cell')
    const name = isSplit ? Numbers.text(row[fill]) : usual
    const place = Track.place(names, `${isSplit || color}${name}${owner}`)
    const series = (all[place] ??= {
      dot,
      fill: color ?? palette[place % palette.length] ?? label,
      look,
      name,
    })
    series.scale ??= scale
    return place
  }
}

/** Returns the field of a channel, or nothing for a constant. */
function nameOf(channel: unknown) {
  return typeof channel === 'string' ? channel : undefined
}

/** Returns the name of one field, or the one of its axis. */
function fieldOf(options: Options, way: 'x' | 'y'): string {
  const [first, second] = [options[way]].flat()
  return (second === undefined && nameOf(first)) || (options.axis?.[way] ?? way)
}

/**
 * Returns the middle of an item. No name lies between two names, so the first
 * one counts there.
 */
function middleOf(track: Axis.Track, pair: Scene.Pair): number {
  const { scale } = track
  const [from, to] = pair
  return scale.isBand ? Math.floor((from + to) / 2) : (from + to) / 2
}

/**
 * Adds the items to the values of the chart, for a tooltip. The description and
 * the axes come from the other marks, so this step comes last.
 */
function show(
  scene: Scene.Scene,
  source: Scene.Source,
  isUpright: boolean,
  data: readonly Chart.Row[],
  mark: number,
): void {
  const [base, values, items] = source
  const { sources } = scene
  const shown = items.filter(({ shape }) => shape)
  // Items without bars or lines decide the direction in which a reader moves.
  if (!sources[0]) Object.assign(scene, { isLevel: !isUpright })
  // The hidden items count for the decimals of a tooltip.
  sources.push([
    base,
    values,
    shown,
    items.map(({ at }) => at),
    undefined,
    data,
    items,
    mark,
  ])
}

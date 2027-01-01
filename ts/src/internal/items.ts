/**
 * @module The items of cells and of dots: their series, their values, and their
 * colors.
 */
import type * as Axis from '../Axis.js'
import type * as Chart from '../Chart.js'
import type * as Label from '../Label.js'
import type * as Look from '../Look.js'
import type * as Marker from '../Marker.js'
import type * as Scale from '../Scale.js'
import type * as Scene from '../Scene.js'
import type * as Theme from '../Theme.js'
import * as Numbers from './numbers.js'
import { runLate } from './scene.js'
import * as Spots from './spots.js'
import * as Track from './track.js'

export type Options = Spots.Lists & {
  /**
   * A field that makes one series of each of its values, or a color.
   * `Scale.color('calls')` colors each item by its number.
   */
  readonly fill?: Scale.Color | Theme.Paint | string | undefined
  /**
   * Whether `y` holds the values. Without it, the direction of the chart
   * decides.
   */
  readonly isUpright?: boolean | undefined
  /** Writes words at each item, such as `Label.create()`. */
  readonly label?: Label.Label | undefined
  /**
   * The paint apart from the color, such as `Look.create({ opacity: 0.5 })`.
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
) {
  const {
    names,
    series: all,
    sources: { length: mark },
    theme: { series: palette },
  } = scene
  const {
    data = scene.data,
    fill,
    isUpright = !scene.isLevel,
    look,
    name: own,
    x,
    y,
  } = options
  // A cell has the names of its fields on both axes.
  const isField = (channel: unknown) =>
    typeof channel === 'string' || Array.isArray(channel)
  const preset = scene.isLevel ? 'y' : 'x'
  const named = dot
    ? preset
    : (['x', 'y'] as const)
        .filter((way) => way === preset || isField(options[way]))
        .join('')
  const spots: (readonly [spot: Spots.Spot, step: number])[] = []
  const add = (own: readonly Spots.Spot[], step: number) => {
    for (const spot of own) spots.push([spot, step])
  }
  const [, across, down, isFixed] = Spots.readLists(
    scene,
    options,
    add,
    named,
    !dot,
  )
  const [base, values] = isUpright ? [across, down] : [down, across]
  const list = [isUpright ? y : x].flat()
  const color = typeof fill === 'object' ? fill : undefined
  const isSplit = typeof fill === 'string'
  const scale = typeof fill === 'function' ? fill(data) : undefined
  // Rows of its own keep a mark without a name apart from the others.
  const owner =
    isSplit ||
    (own !== undefined && !list[1]) ||
    !options.data ||
    `-${names.size}`
  const fields = [fieldOf(options, 'x'), fieldOf(options, 'y')] as const

  const seriesOf = (row: Chart.Row, field: string | undefined) => {
    // A mark at a fixed place explains the data, so it has the color of the
    // text.
    if (isFixed && !fill) return -1
    const title =
      (list[1] ? (field ?? own) : (own ?? field)) ?? (dot ? 'dot' : 'cell')
    const name = isSplit ? Numbers.text(row[fill]) : (scale?.field ?? title)
    const place = Track.place(names, `${isSplit || color}${name}${owner}`)
    all[place] ??= {
      dot,
      fill: color ?? palette[place % palette.length]!,
      look,
      name,
    }
    all[place].scale ??= scale
    return place
  }
  const items = spots.map(([spot, step]): Item => {
    const { row, x, y } = spot
    const field = nameOf(list[step])
    const share = scale?.shareOf(row)
    // The color of a cell is its value, and a dot has the one on its axis.
    const [measured] = values.scale.isBand ? [] : isUpright ? y : x
    const cell = scale && !dot ? row[scale.field] : measured
    const value = Number.isFinite(cell) ? (cell as number) : NaN
    const place = [middleOf(across, x), middleOf(down, y)] as const
    return {
      at: place[isUpright ? 0 : 1],
      field: field ?? '',
      fields,
      from: 0,
      kind: dot ? 'dot' : 'cell',
      mark,
      place,
      row,
      series: scale && share === undefined ? -1 : seriesOf(row, field),
      share,
      spot,
      to: value,
      value,
    }
  })
  if (!isFixed)
    runLate(scene, () => show(scene, [base, values, items], isUpright, data))
  const writeLabels = options.label?.(
    scene,
    [base, values, items],
    dot ? 'top' : 'center',
  )
  /**
   * Returns the color of an item. `preset` is the one of an item without a
   * series.
   */
  const paint = ({ series, share }: Item, preset: Theme.Paint) => {
    const own = all[series]?.fill ?? preset
    return share === undefined ? own : scale!.paint(scene, own, share)
  }
  return { across, base, down, isFixed, items, paint, writeLabels }
}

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
  ])
}

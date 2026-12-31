/** @module The values beside the marks, or other words. */
import {
  add,
  beside,
  formatOf,
  type Side,
  type Spot,
  typeOf,
} from './internal/beside.js'
import { optionalOf } from './internal/extent.js'
import * as Numbers from './internal/numbers.js'
import { placesOf } from './internal/places.js'
import { holds, outerOf } from './internal/scene.js'
import * as Text from './internal/text.js'
import type {
  Entry,
  Rect,
  Row,
  Scene,
  Shape,
  Source,
} from './internal/types.js'

/**
 * Reserves the space for the labels of a mark. It returns a function that writes them after every
 * other text. A line and an area call it once for each series, with its values. `preset` is the
 * place on a mark that is no bar and no line.
 */
export type Label = (
  scene: Scene,
  source: Source,
  preset?: 'center' | 'top',
) => (entries?: readonly Entry[]) => void

/** What a label can say about one value. */
export type Words = {
  /** The position on the base axis, such as the name of a month. */
  readonly category: string
  /** The value on its axes. A rule has none. */
  readonly entry?: Entry
  /** Writes a number as the axis does, or with the format of the label. */
  readonly format: Numbers.Format
  /** The name of the series. */
  readonly name: string
  /** The count of decimals that the labels of the mark share. */
  readonly places: number
  readonly row: Row
  readonly scene: Scene
  /** The number, or `NaN` for a mark without one. */
  readonly value: number
}

/** Moves, turns, and paints the words beside a mark. The function `place` makes one. */
export type Place = {
  /** Whether the author chose the place. The words then stay, also when they cover another text. */
  readonly isFixed: boolean
  /** Adds the words. `spot` is their usual place beside `box`. */
  readonly write: (
    scene: Scene,
    text: string,
    spot: Spot,
    box: Rect,
    entry?: Entry,
  ) => readonly Shape[]
}

/**
 * Writes the value past the end of each bar, or above each point. A label that would cover another
 * text stays out.
 */
export function label(options: label.Options = {}): Label {
  return (scene, source, preset) => {
    const measure = () => reserve(scene, source, options)
    // The words need every label of the axes, and the frame of level bars measures them.
    if (!scene.isLevel) measure()
    ;(scene.measures ??= []).push(measure)

    let words: ReadonlyMap<Entry, string> | undefined
    return (entries = source[2]) => {
      words ??= read(scene, source, options)
      for (const entry of entries) {
        const text = words.get(entry)
        if (text && entry.box) draw(scene, source, options, entry, text, preset)
      }
    }
  }
}

export declare namespace label {
  type Options = {
    /** Writes the values. Without it, they have the format of their axis. */
    readonly format?: Numbers.Format | undefined
    /** Another place or paint, such as `place({ position: 'inside_top' })`. */
    readonly place?: Place | undefined
    /** Returns other words, such as `({ row }) => \`${row.orders} orders\``. */
    readonly text?: ((words: Words) => string) | undefined
  }
}

/** Returns the values without another part of their stack beyond them. */
function endsOf(scene: Scene, source: Source): readonly Entry[] {
  const [, values, entries] = source
  const isOuter = outerOf(scene)
  // The axis of a stack in percent has no place for the values.
  return entries.filter(
    (entry) => entry.slot === undefined || (!values.share && isOuter(entry)),
  )
}

function growsOf(source: Source, entry: Entry) {
  const [, { extra }] = source
  const { from, isRange, to } = entry
  return (isRange || to >= from) !== !!extra?.reverse
}

/** Returns the words of each value with a label. */
function read(
  scene: Scene,
  source: Source,
  options: label.Options,
): ReadonlyMap<Entry, string> {
  const { format: own, place, text: say } = options
  const [base, values, entries] = source
  // A label of the author stands on each part of a stack, and it shows the value of this part.
  const isOwn = place?.isFixed || say
  const shown = isOwn ? entries : endsOf(scene, source)
  const numbers = shown.map(({ isRange, slot, to, value }) =>
    isRange || isOwn || slot === undefined ? value : to,
  )
  const known = numbers.filter((value) => !Number.isNaN(value))
  const places = known.reduce(
    (most, value) => Math.max(most, placesOf(value)),
    0,
  )
  const format = own ?? formatOf(values)
  return new Map(
    shown.map((entry, i) => {
      const value = numbers[i]!
      if (!say) return [entry, Number.isNaN(value) ? '' : format(value, places)]
      const { at, row, series } = entry
      const isPlaced = Number.isFinite(at)
      const category = isPlaced
        ? (base.scale.name?.(base, at) ?? Numbers.text(at))
        : ''
      const name = scene.series[series]?.name ?? ''
      return [
        entry,
        say({ category, entry, format, name, places, row, scene, value }),
      ]
    }),
  )
}

/** Reserves the space past the bars. */
function reserve(scene: Scene, source: Source, options: label.Options): void {
  if (options.place?.isFixed) return
  const type = typeOf(scene)
  const words = scene.isLevel && read(scene, source, options)
  for (const entry of endsOf(scene, source)) {
    if (entry.slot === undefined) continue
    const { left, right } = scene.room ?? { left: 0, right: 0 }
    const width = words ? Text.width(words.get(entry)!, type) + 5 : 0
    const grows = growsOf(source, entry)
    if (!words) scene.hang = Math.max(scene.hang, grows ? 0 : type[1])
    else if (grows) scene.room = { left, right: Math.max(right, width) }
    else scene.room = { left: Math.max(left, width), right }
  }
}

/** Adds the words of one value. */
function draw(
  scene: Scene,
  source: Source,
  options: label.Options,
  entry: Entry,
  text: string,
  preset?: 'center' | 'top',
): void {
  const { place } = options
  const { isLevel, theme } = scene
  const { ink, slot } = entry
  const [{ slots, step = 0 }] = source
  const type = typeOf(scene)
  const isBar = slot !== undefined
  const [x, y, wide, high] = entry.box!
  // A label lies beside the point of a line, also when the line does not show it.
  const half = isBar || preset ? 0 : (theme.sizes?.dot?.size ?? 8) / 2
  if (half && !holds(scene, [x, y])) return
  // A label wider than its bar would touch the next one.
  const isWide = isLevel
    ? step < type[0]
    : Text.width(text, type) > (slots.size > 1 ? step : step / 0.68)
  if (isBar && !place?.isFixed && isWide) return
  const box: Rect = [x - half, y - half, wide + half * 2, high + half * 2]
  const way = growsOf(source, entry) ? 1 : -1
  const down = isBar ? -way : preset === 'center' ? 0 : -1
  const side: Side = isBar && isLevel ? [way, 0] : [0, down]
  const spot = beside(box, side, type)
  const style = ink && spot.isInside ? { fill: ink } : undefined
  const shapes = place?.write(scene, text, spot, box, entry) ?? [
    add(scene, text, spot, style),
  ]
  const optional = optionalOf(scene)
  // A turned text stays where it is.
  for (const shape of shapes) {
    shape[4] = [entry]
    if (!place?.isFixed && !shape[1]['transform']) optional.add(shape)
  }
}

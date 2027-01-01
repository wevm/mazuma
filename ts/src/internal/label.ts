/**
 * @module Reserves the space for the values beside the marks, and writes them.
 */
import type * as Label from '../Label.js'
import type * as Scene from '../Scene.js'
import { add, beside, formatOf, typeOf } from './beside.js'
import type { Side } from './beside.js'
import { optionalOf } from './extent.js'
import * as Numbers from './numbers.js'
import { placesOf } from './places.js'
import { holds, outerOf } from './scene.js'
import * as Text from './text.js'

/** Returns the words of each value with a label. */
export function read(
  scene: Scene.Scene,
  source: Scene.Source,
  options: Label.create.Options,
): ReadonlyMap<Scene.Entry, string> {
  const { format: own, place, text: say } = options
  const [base, values, entries] = source
  // A label of the author stands on each part of a stack, and it shows the
  // value of this part.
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
export function reserve(
  scene: Scene.Scene,
  source: Scene.Source,
  options: Label.create.Options,
): void {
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
export function draw(
  scene: Scene.Scene,
  source: Scene.Source,
  options: Label.create.Options,
  entry: Scene.Entry,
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
  // A label lies beside the point of a line, also when the line does not show
  // it.
  const half = isBar || preset ? 0 : (theme.sizes?.dot?.size ?? 8) / 2
  if (half && !holds(scene, [x, y])) return
  // A label wider than its bar would touch the next one.
  const isWide = isLevel
    ? step < type[0]
    : Text.width(text, type) > (slots.size > 1 ? step : step / 0.68)
  if (isBar && !place?.isFixed && isWide) return
  const box: Scene.Rect = [x - half, y - half, wide + half * 2, high + half * 2]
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

/** Returns the values without another part of their stack beyond them. */
function endsOf(
  scene: Scene.Scene,
  source: Scene.Source,
): readonly Scene.Entry[] {
  const [, values, entries] = source
  const isOuter = outerOf(scene)
  // The axis of a stack in percent has no place for the values.
  return entries.filter(
    (entry) => entry.slot === undefined || (!values.share && isOuter(entry)),
  )
}

function growsOf(source: Scene.Source, entry: Scene.Entry) {
  const [, { extra }] = source
  const { from, isRange, to } = entry
  return (isRange || to >= from) !== !!extra?.reverse
}

/** @module The values beside the bars. */
import * as Numbers from './internal/numbers.js'
import type { Entry, Scene, Shape, Source } from './internal/scene.js'
import * as Text from './internal/text.js'

/** Reserves the space for the values of a mark, and writes them after every other text. */
export type Label = (scene: Scene, source: Source) => void

const size = 11
const line = 13

/** The distance between a bar and its label. */
const gap = 5

/** The height of a capital letter. */
const rise = size * 0.7

/** Returns the count of decimals that a value needs in a text. */
function placesOf(value: number): number {
  const most = Math.abs(value) < 1 ? 6 : 2
  let count = 0
  for (; count < most; count++) {
    const scaled = Math.abs(value) * Numbers.power(count)
    if (Math.abs(scaled - Math.round(scaled)) < 1e-6) break
  }
  return count
}

/** Returns the labels of the outer bars. A stack shows its sum. */
function write({ entries, values }: Source) {
  const outer = new Map<string, Entry>()
  for (const entry of entries)
    outer.set(`${entry.slot} ${entry.at} ${entry.value < 0}`, entry)
  const ends = new Set(outer.values())
  const places = Math.max(...[...ends].map((entry) => placesOf(entry.to)))
  return entries.filter((entry) => ends.has(entry)).map((entry) => {
    const text = (values.format ?? Numbers.fixed)(entry.to, places)
    const width = Text.width(text, size, Text.semibold)
    return { entry, grows: entry.to >= entry.from, text, width }
  })
}

/** Returns the space of a text on the card. */
function extentOf([, attributes, text]: Shape) {
  const { 'font-size': size, 'font-weight': weight, 'text-anchor': anchor, x, y } =
    attributes as Record<string, number | string>
  const width = Text.width(text as string, size as number, weight ? Text.semibold : Text.regular)
  const left = (x as number) - (anchor === 'end' ? width : anchor ? width / 2 : 0)
  const low = y as number
  return { left, low, right: left + width, top: low - (size as number) * 0.75 }
}

type Extent = ReturnType<typeof extentOf>

const covers = (a: Extent, b: Extent) =>
  a.left < b.right + 2 && b.left < a.right + 2 && a.top < b.low && b.top < a.low

/** Writes the value past the end of each bar. A label that would cover another text stays out. */
export const label = (): Label => (scene, source) => {
  const { room } = scene
  for (const { grows, width } of write(source))
    if (!scene.direction) room[2] = Math.max(room[2], grows ? 0 : line)
    else room[grows ? 1 : 0] = Math.max(room[grows ? 1 : 0], width + gap)
  scene.late.push(() => draw(scene, source))
}

function draw(scene: Scene, source: Source): void {
  const { direction: isLevel, height, texts, theme, width: edge } = scene
  const { base, values: { names } } = source
  const step = base.step!
  const taken = texts.map(extentOf)
  for (const { entry, grows, text, width } of write(source)) {
    const [x, y, wide, high] = entry.box!
    // A label wider than its bar would touch the next one.
    if (isLevel ? step < size : width > (names.size > 1 ? step : step / 0.68)) continue
    const place = {
      x: isLevel ? (grows ? x + wide + gap : x - gap) : x + wide / 2,
      y: isLevel ? y + high / 2 + rise / 2 : grows ? y - gap : y + high + gap + rise,
      'font-size': size,
      'font-weight': 600,
      'text-anchor': isLevel ? (grows ? undefined : 'end') : 'middle',
      'stroke-width': 3,
      'stroke-linejoin': 'round',
      'paint-order': 'stroke',
      stroke: theme.background,
      fill: theme.label,
    }
    const shape: Shape = ['text', place, text]
    const { left, right } = extentOf(shape)
    place.x += Math.max(2 - left, 0) || Math.min(edge - 2 - right, 0)
    const own = extentOf(shape)
    if (own.left < 0 || own.right > edge || own.top < 0 || own.low > height) continue
    if (taken.some((other) => covers(own, other))) continue
    taken.push(own)
    texts.push(shape)
  }
}

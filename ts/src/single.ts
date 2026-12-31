/** @module A tooltip that answers with one mark at a time, such as a dot or a cell. */
import * as Numbers from './internal/numbers.js'
import { nearest, shapesAt } from './internal/pointer.js'
import { neighbor, roomOf } from './internal/room.js'
import * as Stops from './internal/stops.js'
import type { Reading, Scene, Stop } from './internal/types.js'
import type { Mode } from './mode.js'
import { distance } from './shared.js'

/** Returns the values of a dot: its place on both axes, and its size. */
function readDot(scene: Scene, found: Stops.Found) {
  const { series } = scene
  const {
    entry,
    isLevel,
    read,
    source: [base, values],
  } = found
  const { fields, place, size } = entry
  const { shape, ...reading } = read()
  const tracks = isLevel ? [values, base] : [base, values]
  const readings: Reading[] = tracks.map((track, i) => ({
    ...reading,
    name: track.extra?.title?.text ?? fields![i]!,
    // The values of one dot share its shape, and the first one names it.
    shape: i ? undefined : shape,
    text: Stops.wordOf(track, place![i]!),
  }))
  if (size !== undefined)
    readings.push({
      ...readings[1]!,
      name: fields![2]!,
      text: Numbers.plain(size),
      value: size,
    })
  return { readings, title: (series[1] && series[entry.series]?.name) || '' }
}

/** Makes a position of each mark. The nearest one answers a pointer at any place of the chart. */
export const single: Mode = {
  aim(board, [x, y], event) {
    const { stage, stops } = board
    // When marks lie on each other, a reader sees the one on top.
    const top = shapesAt(stage, event).find((at) =>
      stops.some(({ shape }) => shape === at),
    )
    const found = stops.findIndex(
      ({ shape }) => top !== undefined && shape === top,
    )
    const far = (stop: Stop) => distance(stop, x, y, stage.scene.isLevel)
    return [found < 0 ? nearest(stops, far) : found]
  },
  place(board, stop, readings) {
    const {
      plot: [left, , across],
    } = board.stage.scene
    return [
      stop.x,
      stop.y,
      ...roomOf(board, stop, readings, stop.x < left + across / 2),
    ]
  },
  step({ stops, target: [at] }, key) {
    const last = stops.length - 1
    const step = (more: string, less: string) =>
      key === more ? 1 : key === less ? -1 : 0
    const across = step('ArrowRight', 'ArrowLeft')
    const down = step('ArrowDown', 'ArrowUp')
    const page = step('PageDown', 'PageUp')
    const edge = step('End', 'Home')
    if (!across && !down && !page && !edge) return undefined
    if (edge) return [edge > 0 ? last : 0]
    if (at < 0) return [0]
    return [
      page
        ? Numbers.clamp(at + page, 0, last)
        : neighbor(stops, at, across, down),
    ]
  },
  stops(scene, { formats }) {
    const isLevel = Stops.isUpright(scene, Stops.baseOf(scene, {}))
    return Stops.list(scene, formats)
      .map((found) => {
        const {
          entry: { kind },
          read,
          title,
        } = found
        const tell = () => ({ readings: [read()], title: title() })
        return {
          ...found,
          read: kind === 'dot' ? () => readDot(scene, found) : tell,
        }
      })
      .sort((a, b) => a.along - b.along || (isLevel ? a.x - b.x : a.y - b.y))
  },
}

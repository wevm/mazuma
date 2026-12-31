/** @module A chart on its way to a picture. Each part of a chart reads it, and adds to it. */
import type { Chart } from '../chart.js'
import type { Format } from './numbers.js'
import type { Entry, Scene, Track } from './types.js'

/** Returns whether an axis measures values. An axis with positions alone does not. */
export const isMeasure = ({ sources }: Scene, track: Track): boolean =>
  sources.some(([, values]) => values === track) ||
  !(track.cells || sources.some(([base]) => base === track))

/** Returns the distinct positions on a base axis, from the first one to the last one. */
export const positionsOf = (
  { sources }: Scene,
  track: Track,
): readonly number[] => {
  const all = sources.flatMap(([base, , entries, positions]) =>
    base === track ? (positions ?? entries.map(({ at }) => at)) : [],
  )
  return [...new Set(all.concat(track.cells ?? []))].sort((a, b) => a - b)
}

/** Returns the smallest distance between two positions. A bar never reaches the next one. */
export const gapOf = (sorted: readonly number[]): number | undefined =>
  sorted[1] === undefined
    ? undefined
    : sorted
        .slice(1)
        .reduce((gap, at, i) => Math.min(gap, at - sorted[i]!), Infinity)

/** Adds a step after every mark. */
export function runLate(scene: Scene, step: () => void): void {
  const { settle } = scene
  scene.settle = () => {
    settle?.()
    step()
  }
}

/** Returns a test for the values without another part of their stack beyond them. */
export function outerOf({ lasts }: Scene): (entry: Entry) => boolean {
  const outer = new Set(lasts.values())
  return (entry) => !!entry.isRange || outer.has(entry)
}

/** Returns whether a point lies in the plot. */
export const holds = ({ plot }: Scene, point: readonly number[]): boolean =>
  point.every(
    (at, i) => at >= plot[i]! - 0.01 && at <= plot[i]! + plot[i + 2]! + 0.01,
  )

/** Returns every value of a chart, also the ones without a value or outside a range. */
export const everyOf = ({ sources }: Scene): readonly Entry[] =>
  sources.flatMap(([, , entries, , , , every = entries]) => every)

/** Returns the values that a chart shows. */
export const entriesOf = ({ sources }: Scene): readonly Entry[] =>
  sources.flatMap(([, , entries]) => entries)

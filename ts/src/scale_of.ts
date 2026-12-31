/** @module Turns values into pixels and back, with the axes of a drawn chart. */
import * as Track from './internal/track.js'
import type { Scene } from './internal/types.js'

/** An axis of a drawn chart. */
export type AxisScale = {
  /**
   * Returns the value at a pixel: a name, a number, or milliseconds since 1970. A pixel outside the
   * axis has the value of its end.
   */
  readonly invert: (px: number) => number | string
  /** Returns the pixel of a value, or `undefined` for an unknown name. */
  readonly px: (value: Date | number | string) => number | undefined
  /** The pixels at the two ends. */
  readonly range: readonly [from: number, to: number]
  /** Returns the value nearest to a pixel: one of the data, or one with a label. */
  readonly snap: (
    px: number,
    to?: 'data' | 'ticks',
  ) => number | string | undefined
  /** The values with a label. */
  readonly ticks: readonly (number | string)[]
}

/** Returns an axis by its name, such as `x` or `y2`, in pixels of the chart. */
export function scaleOf(scene: Scene, name: string): AxisScale | undefined {
  const track = scene.tracks[name]
  if (!track) return undefined
  const { hi, labels, lo, names, range, scale } = track
  const all = [...names.keys()]
  /** Returns the value at a place of the axis. An axis with names counts them from 0. */
  const valueOf = (at: number) => (scale.isBand ? all[at]! : at || 0)
  const at = (value: Date | number | string) => {
    if (scale.isBand) return names.get(`${value}`)
    return scale.read
      ? scale.read(track, value instanceof Date ? Number(value) : value)
      : Number(value)
  }
  const data = scene.sources.flatMap(([base, values, entries]) => [
    ...(base === track ? entries.map((entry) => entry.at) : []),
    ...(values === track ? entries.map((entry) => entry.to) : []),
  ])
  return {
    invert(px) {
      // Each half of the axis is closer to the pixel than the last one. This also holds for a scale
      // that bends its values.
      let [low, high] = [lo, hi]
      const isUp = range[1] > range[0]
      for (let i = 0; i < 60; i++) {
        const middle = (low + high) / 2
        if (Track.px(track, middle) < px === isUp) low = middle
        else high = middle
      }
      return valueOf(
        scale.isBand
          ? Math.min(Math.max(Math.round(low), 0), all.length - 1)
          : low,
      )
    },
    px(value) {
      const place = at(value)
      return place === undefined || Number.isNaN(place)
        ? undefined
        : Track.px(track, place)
    },
    range,
    snap(px, to = 'data') {
      const far = (place: number) => Math.abs(Track.px(track, place) - px)
      const places = to === 'ticks' ? labels.map(([, place]) => place) : data
      if (!places.length) return undefined
      return valueOf(
        places.reduce((near, place) => (far(place) < far(near) ? place : near)),
      )
    },
    ticks: labels.map(([, place]) => valueOf(place)),
  }
}

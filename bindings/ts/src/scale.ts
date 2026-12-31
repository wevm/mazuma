/** @module Turns values into pixels and back, with the scales that the core chose. */
import type { Axis, Data } from './internal/data.js'

export type Scale = {
  /** Returns the value at a pixel: a name, a number, or milliseconds since 1970. */
  readonly invert: (px: number) => number | string
  /** Returns the pixel of a value, or `undefined` for an unknown name. */
  readonly px: (value: Date | number | string) => number | undefined
  /** The pixels at the two ends. */
  readonly range: readonly [number, number]
  /**
   * Returns the value that is nearest to a pixel: one of the data, or one with a label. It returns
   * `undefined` for a scale without values. The values of a base axis with numbers have the
   * precision of a hundredth of a pixel.
   */
  readonly snap: (px: number, to?: 'data' | 'ticks') => number | string | undefined
  /** The values with a label: names, numbers, or milliseconds since 1970. */
  readonly ticks: readonly (number | string)[]
  readonly type: Axis['type']
}

/**
 * Returns the scale of an axis of a chart on the page, in CSS pixels. `width` is the width of its
 * element.
 */
export function from(data: Data | undefined, name: string, width?: number): Scale | undefined {
  const axis = data?.axes.find((axis) => axis.name === name)
  if (!data || !axis) return undefined
  const ratio = (width ?? data.size[0]) / data.size[0]
  const values = listValues(data, axis)
  return create({ ...axis, range: [axis.range[0] * ratio, axis.range[1] * ratio] }, values)
}

/** Returns the values of the data on an axis. A value of another axis lies at another pixel. */
function listValues({ level, stops = [], sync }: Data, axis: Axis): readonly number[] {
  const { invert, px } = create(axis)
  if (axis.type === 'category') return []
  const isX = axis.name.startsWith('x')
  if (isX === !!level)
    return stops.map((stop, i) => sync?.at[i] ?? (invert(stop[isX ? 0 : 1]) as number))
  return stops.flatMap((stop) =>
    stop[4]
      .filter((reading) => Math.abs(px(reading[2])! - reading[isX ? 4 : 5]) < 0.05)
      .map((reading) => reading[2]),
  )
}

/**
 * Makes a scale from an axis. A scene has its axes in `axes`. `values` are the numbers of the data
 * for `snap`. An axis with names knows its own.
 */
export function create(axis: Axis, values: readonly number[] = []): Scale {
  const power = axis.exponent ?? 1
  const bend = (value: number) => {
    if (axis.type === 'log') return Math.log10(value)
    if (axis.type === 'power') return Math.sign(value) * Math.abs(value) ** power
    return value
  }
  const straighten = (value: number) => {
    if (axis.type === 'log') return 10 ** value
    if (axis.type === 'power') return Math.sign(value) * Math.abs(value) ** (1 / power)
    return value
  }
  const [low, high] = [bend(axis.domain[0]), bend(axis.domain[1])]
  const [from, to] = axis.range
  const names = axis.names ?? []
  const isNamed = axis.type === 'category'
  const ticks = isNamed ? axis.ticks.map((at) => names[at] ?? '') : axis.ticks
  const toPixel = (value: Date | number | string) => {
    const number = isNamed
      ? names.indexOf(String(value))
      : typeof value === 'string'
        ? Date.parse(value)
        : Number(value)
    if (Number.isNaN(number) || (isNamed && number < 0)) return undefined
    return from + ((bend(number) - low) / (high - low)) * (to - from)
  }

  return {
    invert(px) {
      const value = straighten(low + ((px - from) / (to - from)) * (high - low))
      if (!isNamed) return value
      return names[Math.max(0, Math.min(Math.round(value), names.length - 1))] ?? ''
    },
    px: toPixel,
    range: axis.range,
    snap(px, kind = 'data') {
      const all: readonly (number | string)[] = kind === 'ticks' ? ticks : isNamed ? names : values
      const far = all.map((value) => Math.abs(toPixel(value)! - px))
      return all[far.indexOf(far.reduce((a, b) => Math.min(a, b), Number.POSITIVE_INFINITY))]
    },
    ticks,
    type: axis.type,
  }
}

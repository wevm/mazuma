/** @module Turns values into pixels and back, with the scales that the core chose. */
import type { Axis, Data } from './internal/data.js'

export type Scale = {
  /** Returns the value at a pixel: a name, a number, or milliseconds since 1970. */
  readonly invert: (px: number) => number | string
  /** Returns the pixel of a value, or `undefined` for an unknown name. */
  readonly px: (value: Date | number | string) => number | undefined
  /** The pixels at the two ends. */
  readonly range: readonly [number, number]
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
  return create({ ...axis, range: [axis.range[0] * ratio, axis.range[1] * ratio] })
}

/** Makes a scale from an axis. A scene has its axes in `axes`. */
export function create(axis: Axis): Scale {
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

  return {
    invert(px) {
      const value = straighten(low + ((px - from) / (to - from)) * (high - low))
      if (!isNamed) return value
      return names[Math.max(0, Math.min(Math.round(value), names.length - 1))] ?? ''
    },
    px(value) {
      const number = isNamed
        ? names.indexOf(String(value))
        : typeof value === 'string'
          ? Date.parse(value)
          : Number(value)
      if (Number.isNaN(number) || (isNamed && number < 0)) return undefined
      return from + ((bend(number) - low) / (high - low)) * (to - from)
    },
    range: axis.range,
    ticks: isNamed ? axis.ticks.map((at) => names[at] ?? '') : axis.ticks,
    type: axis.type,
  }
}

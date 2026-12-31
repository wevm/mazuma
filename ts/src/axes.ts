/** @module The axes with every option. */
import type { Axes } from './chart.js'
import { frame } from './internal/frame.js'
import type { Axis, Ends, Extra, Sides } from './internal/types.js'

/** Moves the options that only a frame reads into `extra`, and completes the margin. */
export function optionsOf(options: axes.Options, room: axes.Space): Axes {
  const { margin } = room
  const own = Object.entries(options).map(([name, axis]) => {
    // The scale writes its own list of labels.
    const { labels: _, ...rest } = axis ?? {}
    return [name, { ...rest, extra: axis ?? {} }]
  })
  const none = { bottom: 0, left: 0, right: 0, top: 0 }
  const space =
    typeof margin === 'number'
      ? { bottom: margin, left: margin, right: margin, top: margin }
      : margin && { ...none, ...margin }
  return { ...Object.fromEntries(own), margin: space }
}

/**
 * Takes titles, sides, turned labels, and more than two axes. A chart without this function takes
 * the options of `Axis` alone, and it loads less code.
 */
export function axes(options: axes.Options = {}, space: axes.Space = {}): Axes {
  return {
    ...optionsOf(options, space),
    frame,
  }
}

export declare namespace axes {
  type Options = {
    readonly [name: `${'x' | 'y'}${string}`]: (Axis & Extra & Range) | undefined
  }
  type Range = {
    /**
     * Decides the range before the ends take round values, such as `free`. Without it, bars start
     * at zero, and a line follows its data.
     */
    readonly ends?: Ends | undefined
  }
  type Space = {
    /** Fixes the pixels between the card and the marks. The labels lie in this space. */
    readonly margin?: number | Partial<Sides> | undefined
  }
}

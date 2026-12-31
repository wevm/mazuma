/** @module The shapes of a mark for the functions of an app. */
import type { Mark } from '../chart.js'
import type { Attributes, Entry, Paint, Row, Scene, Shape } from './types.js'

/** A shape in the picture: its geometry in pixels, its colors, and what it shows. */
export type Drawn = {
  /** The color of its inside, or of its line. */
  readonly colors: Paint | undefined
  /** The outline of a path. */
  readonly d: string | undefined
  /** The row of the data. The line of a series has many rows, so it has none here. */
  readonly datum: Row | undefined
  readonly height: number
  /** The name of the series. */
  readonly name: string | undefined
  /** The element of SVG, such as `path` or `circle`. */
  readonly type: string
  readonly value: number | undefined
  readonly width: number
  /** The left end. A point has its middle here, and no width. */
  readonly x: number
  readonly y: number
}

/** Changes a shape, or keeps it with `undefined`. `place` is its place in the picture, from 0. */
export type Change = (drawn: Drawn, shape: Shape, place: number) => Shape | undefined

/** Runs a function for each shape of a mark, after the mark has drawn all of them. */
export const each =
  (mark: Mark, change: Change): Mark =>
  (scene) => {
    const { shapes, sources } = scene
    const first = sources.length
    const draw = mark(scene)
    const own = sources.slice(first)
    return () => {
      const start = shapes.length
      draw()
      const entries = new Map(own.flatMap(([, , all]) => all.map((entry) => [entry.shape, entry])))
      for (const [i, shape] of shapes.entries()) {
        const entry = entries.get(i + 1)
        const values = entry ? [entry] : shape[4]
        // The area behind the bars shows no value, and a gradient is no shape.
        const isExtra = shape[0] === 'defs' || (own[0] && !values)
        if (i < start || isExtra) continue
        // A clipped path lies in a document of its own.
        const inner = shape[0] === 'svg' ? (shape[2] as readonly Shape[])[0]! : shape
        const next = change(describe(scene, inner, values), inner, i)
        if (!next) continue
        const [name, attributes, content] = inner === shape ? next : [...shape.slice(0, 2), [next]]
        shapes[i] = [name, attributes, content, undefined, shape[4]] as Shape
      }
    }
  }

function describe(scene: Scene, shape: Shape, values: readonly Entry[] = []): Drawn {
  const [type, attributes] = shape
  const [first, second] = values
  const entry = second ? undefined : first
  const [x, y, width, height] = entry?.box ?? boxOf(attributes) ?? scene.plot
  const paints = [attributes['fill'], attributes['stroke']]
  return {
    colors: paints.find((paint) => typeof paint === 'object') as Paint | undefined,
    d: attributes['d'] as string | undefined,
    datum: entry?.row,
    height,
    // A cell without a number belongs to no series.
    name: first && scene.series[first.series]?.name,
    type,
    value: entry?.value,
    width,
    x,
    y,
  }
}

/** Returns the box of a rule. */
function boxOf({ x1, x2, y1, y2 }: Attributes) {
  if (x1 === undefined) return undefined
  const [left, right, top, low] = [x1, x2, y1, y2] as [number, number, number, number]
  const [width, height] = [Math.abs(right - left), Math.abs(low - top)]
  return [Math.min(left, right), Math.min(top, low), width, height] as const
}

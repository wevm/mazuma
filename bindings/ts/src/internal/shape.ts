/** @module A picture as shapes with names and numbers, and the way of each shape. */
import type { Chart } from '../chart.js'
import type * as Custom from './custom.js'
import type { Data } from './data.js'
import * as Form from './form.js'
import * as Names from './names.js'

/** A shape on the page, where it is, and where it would come to rest by its speed. */
export type Shape = Names.Named & {
  aim: readonly number[]
  /** Whether a function drew it beside the shape of a mark. It then fades with the next change. */
  readonly isCopy?: boolean | undefined
  readonly form: Form.Form
  now: readonly number[]
  readonly slot?: Custom.Slot | undefined
}

/** What a page showed before a new drawing. */
export type Picture = {
  readonly chart: Chart
  /** The color of each shape, by the text of its paint. */
  readonly colors: ReadonlyMap<string, string>
  readonly data: Data
  /** CSS pixels for each pixel of the drawing. */
  readonly scale: number
  readonly shapes: readonly Shape[]
  /** The rules and the definitions that the shapes share. */
  readonly shared: readonly Element[]
  /** The height and the view of the picture. */
  readonly size: Pick<Shape, 'aim' | 'now'>
  /** The place of the tooltip. */
  readonly tooltip?: readonly number[] | undefined
  /** The visible width of the lines while they enter. */
  readonly width?: Pick<Shape, 'aim' | 'now'> | undefined
}

/** The numbers of one shape on their way. The last one is the opacity. */
export type Track = {
  readonly aim: readonly number[]
  /** What the numbers mean, when the way has other pieces than the shape. */
  readonly form?: Form.Form | undefined
  readonly from: readonly number[]
  now: readonly number[]
  readonly put: (numbers: readonly number[]) => void
  /** The shape that the next motion finds here. */
  readonly shape?: Shape | undefined
  readonly to: readonly number[]
  /** Turns the numbers of the track into the ones of the shape, when they differ. */
  readonly toShape?: ((numbers: readonly number[]) => readonly number[]) | undefined
}

export declare namespace read {
  type Options = Names.read.Options & {
    /** Receives the numbers of a shape that a function of an application draws. */
    readonly draw: (shape: Shape, fields: readonly number[]) => void
    readonly slots?: readonly Custom.Slot[] | undefined
    readonly wheel: Form.Wheel
  }
  type Result = { readonly shapes: readonly Shape[]; readonly times: readonly [number, number] }
}

/** Names the shapes of a picture, and reads their numbers. */
export function read(options: read.Options): read.Result {
  const { draw, slots = [], svg, wheel } = options
  const { shapes, times } = Names.read(options)
  const drawn = new Map(slots.map((slot) => [svg.children[slot.place], slot]))
  const all = shapes.map((named): Shape => {
    const slot = drawn.get(named.element)
    const form = Form.from({ ...named, draw: (fields) => draw(shape, fields), wheel })
    const now = [...form.fields, 1]
    const own = slot && { ...slot, element: named.element }
    const shape: Shape = { ...named, aim: now, form, now, slot: own }
    return shape
  })
  return { shapes: all, times }
}

/** Reads a chart, or its JSON. */
export const parse = (chart: Chart | string) =>
  (typeof chart === 'string' ? JSON.parse(chart) : chart) as Chart

/** Turns an old picture into the pixels of a new one. The page can show both in another size. */
export function fit(before: Picture, data: Data, scale: number): Picture {
  const k = before.scale / scale
  if (Math.abs(k - 1) < 1e-6 || !Number.isFinite(k)) return before
  const axes = before.data.axes.map((axis) => {
    return { ...axis, range: [axis.range[0] * k, axis.range[1] * k] as const }
  })
  const shapes = before.shapes.map((shape) => {
    const isAngle = (i: number) =>
      shape.form.kind === 'slice' ? i < 2 : shape.form.kind === 'text' && i === 2
    const grow = (numbers: readonly number[]) =>
      numbers.map((value, i) => (isAngle(i) || i === numbers.length - 1 ? value : value * k))
    return { ...shape, aim: grow(shape.aim), now: grow(shape.now) }
  })
  return { ...before, data: { ...before.data, axes, size: data.size }, shapes }
}

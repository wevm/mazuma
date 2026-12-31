/** @module Runs the functions of an application that move the marks, or that draw them. */
import type { Chart, Drawn } from '../chart.js'
import type { Moment, Moved } from '../motion.js'
import type * as Custom from './custom.js'
import type { Data } from './data.js'
import { clamp, set } from './dom.js'
import * as Form from './form.js'
import type * as Page from './page.js'
import type { Shape, Track } from './shape.js'

type Move = (moment: Moment) => Moved | readonly Moved[] | undefined

export declare namespace replace {
  type Options = {
    readonly chart: Chart
    readonly data: Data
    readonly gone: readonly Shape[]
    readonly isEntry: boolean
    readonly layer: Element
    readonly pairs: ReadonlyMap<Shape, Shape>
    readonly shapes: readonly Shape[]
    /** The ways of the chart. A shape that a function moves leaves this list. */
    readonly tracks: Track[]
  }
  type Result = {
    /** Reads what the functions show now, so that the next motion goes on from there. */
    readonly keep: () => readonly Shape[]
    /** Draws a share of the motion. */
    readonly paint: (progress: number) => void
  }
}

/** The shapes that a function draws in place of one, with their last numbers. */
type Show = {
  readonly forms: { readonly form: Form.Form; now: readonly number[] }[]
  readonly paint: (progress: number) => void
  readonly shape: Shape
}

/** Lets the functions move their marks. */
export function replace(options: replace.Options): replace.Result {
  const { chart, data, gone, isEntry, layer, pairs, shapes, tracks } = options
  const [x, y, width, height] = data.plot
  const [cx, cy] = data.round?.center ?? [x + width / 2, y + height / 2]
  const shows: Show[] = []
  chart.marks.forEach((mark, i) => {
    const move = 'motion' in mark ? (mark.motion as unknown as Move) : undefined
    if (!move) return
    // A copy from the last motion only fades.
    const all = [...shapes, ...gone].filter(
      (shape) => shape.item && shape.mark === i && !shape.isCopy,
    )
    all.forEach((shape, index) => {
      const isGone = gone.includes(shape)
      const old = isGone ? shape : pairs.get(shape)
      const moment: Omit<Moment, 'progress'> = {
        center: [cx, cy],
        count: all.length,
        from: old && toMoved(old, old.now),
        index,
        isEntry,
        plot: { height, width, x, y },
        to: isGone ? undefined : toMoved(shape, [...shape.form.fields, 1]),
      }
      if (!move({ ...moment, progress: 0 })) return
      // The function decides alone, so the motion of the chart leaves this shape.
      const own = tracks.findIndex((track) => track.shape === shape)
      if (own >= 0) tracks.splice(own, 1)
      shape.element.removeAttribute('clip-path')
      const start = old?.now.at(-1) ?? 1
      shows.push(show({ layer, move: (progress) => move({ ...moment, progress }), shape, start }))
    })
  })
  return {
    keep: () => shows.flatMap(keep),
    paint(progress) {
      for (const own of shows) own.paint(progress)
    },
  }
}

/** Writes the last numbers of a function into its shape, and returns the other shapes as copies. */
function keep({ forms: [own, ...others], shape }: Show): readonly Shape[] {
  Object.assign(shape, { aim: own!.now, now: own!.now })
  return others
    .filter(({ now }) => now.at(-1)! > 0)
    .map(({ form, now }, i) => ({
      ...shape,
      aim: now,
      element: form.element,
      form,
      isCopy: true,
      key: `${shape.key} copy ${i}`,
      now,
      slot: undefined,
    }))
}

/** Describes a shape for a function. */
function toMoved({ form, item, slot }: Shape, numbers: readonly number[]): Moved {
  const drawn = slot?.drawn ?? (item as Drawn)
  return { ...Form.describe(form, numbers, drawn), opacity: numbers.at(-1) } as Moved
}

type Options = {
  readonly layer: Element
  readonly move: (progress: number) => ReturnType<Move>
  readonly shape: Shape
  /** The opacity of the old shape. A function does not know that another motion faded it. */
  readonly start: number
}

/** Draws what a function returns. It can return more shapes than one. */
function show({ layer, move, shape, start }: Options): Show {
  const forms: Show['forms'] = [{ form: shape.form, now: shape.now }]
  let first: number | undefined
  const paint = (progress: number) => {
    const found = move(progress)
    const list = (Array.isArray(found) ? found : found ? [found] : []) as readonly Moved[]
    while (forms.length < Math.min(list.length, shapesMax))
      forms.push({ form: copy(shape, layer), now: [] })
    forms.forEach((part, i) => {
      const { form } = part
      const own = list[i]
      const edge = form.kind === 'slice' ? form.fields.slice(6) : []
      const numbers = own ? [...Form.encode(form.kind, own), ...edge] : part.now.slice(0, -1)
      let opacity = own ? clamp(own.opacity ?? 1, 0, 1) : 0
      if (i === 0) {
        // The old shape goes on from the opacity that it had.
        first ??= opacity
        const share = first > start ? start / first : 1
        opacity *= share + (1 - share) * progress
      }
      if (own) form.put(numbers)
      set(form.element, { opacity })
      part.now = [...numbers, opacity]
    })
  }
  return { forms, paint, shape }
}

/** The most shapes that one shape can become. */
const shapesMax = 8

/** Adds a second shape with the paint of the first one. */
function copy({ edge, element, form, item }: Shape, layer: Element): Form.Form {
  const twin = element.cloneNode(true) as Element
  twin.removeAttribute('clip-path')
  layer.append(twin)
  const own = Form.from({ draw: () => {}, edge, element: twin, item, wheel: () => {} })
  return form.element.tagName === 'g' ? { ...own, put: () => {} } : own
}

/** The place of a shape that leaves. React needs another key than the ones of the new shapes. */
const away = 1e6

export declare namespace draw {
  type Options = {
    readonly chart: Chart
    /** What the functions read about the motion. It is absent for a chart at rest. */
    readonly motion?: Drawn['motion']
    readonly page: Page.Page
    /** The shapes with their numbers. The last numbers of a shape count. */
    readonly shapes: readonly (readonly [shape: Shape, fields: readonly number[]])[]
  }
}

/** Draws the shapes that an application replaces, at one moment. */
export function draw({ chart, motion, page, shapes }: draw.Options): void {
  const slots = [...new Map(shapes)].flatMap(([{ element, form, slot }, fields], i) => {
    if (!slot) return []
    const drawn = { ...Form.describe(form, fields, slot.drawn), motion } as Drawn
    if ('d' in drawn && element.tagName === 'g') set(element, { d: drawn.d })
    const place = element.parentElement?.tagName === 'g' ? away + i : slot.place
    return [{ ...slot, drawn, element, place }]
  })
  if (!slots[0]) return
  // React writes into the elements by itself.
  if (page.options.toText) return page.options.onDraw?.(slots)
  for (const { drawn, element, mark } of slots) {
    const { shape } = (chart.marks[mark] ?? {}) as Custom.Painter
    const content = shape?.(drawn)
    if (typeof content === 'string') element.innerHTML = content
  }
}

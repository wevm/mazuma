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
}

/** Lets the functions move their marks. It returns what draws a share of the motion. */
export function replace(options: replace.Options): (progress: number) => void {
  const { chart, data, gone, isEntry, layer, pairs, shapes, tracks } = options
  const [x, y, width, height] = data.plot
  const [cx, cy] = data.round?.center ?? [x + width / 2, y + height / 2]
  const paints: ((progress: number) => void)[] = []
  chart.marks.forEach((mark, i) => {
    const move = 'motion' in mark ? (mark.motion as unknown as Move) : undefined
    if (!move) return
    const all = [...shapes, ...gone].filter((shape) => shape.item && shape.mark === i)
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
      paints.push(paint(shape, layer, (progress) => move({ ...moment, progress })))
    })
  })
  return (progress) => {
    for (const paint of paints) paint(progress)
  }
}

/** Describes a shape for a function. */
function toMoved({ form, item, slot }: Shape, numbers: readonly number[]): Moved {
  const drawn = slot?.drawn ?? (item as Drawn)
  return { ...Form.describe(form, numbers, drawn), opacity: numbers.at(-1) } as Moved
}

/** Draws what a function returns. It can return more shapes than one. */
function paint(
  shape: Shape, layer: Element, move: (progress: number) => ReturnType<Move>,
): (progress: number) => void {
  const forms = [shape.form]
  return (progress) => {
    const found = move(progress)
    const list = (Array.isArray(found) ? found : found ? [found] : []) as readonly Moved[]
    while (forms.length < Math.min(list.length, shapesMax)) forms.push(copy(shape, layer))
    forms.forEach((form, i) => {
      const own = list[i]
      const edge = form.kind === 'slice' ? form.fields.slice(6) : []
      if (own) form.put([...Form.encode(form.kind, own), ...edge])
      set(form.element, { opacity: own ? clamp(own.opacity ?? 1, 0, 1) : 0 })
    })
  }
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

/**
 * @module Shapes with names and numbers, so that two drawings of a chart can
 * pair them.
 */
import type * as Chart from '../Chart.js'
import type * as Scene from '../Scene.js'
import type { Own } from './drawn.js'
import * as Numbers from './numbers.js'

/**
 * The field that names a row, or a function that does from the row and its
 * place in the data.
 */
export type Key = string | ((row: Chart.Row, index: number) => number | string)

/**
 * Names each value, and gives it to its shape. Without `key`, the position on
 * the base axis names a row. A cell between names also has the one of the other
 * axis. A dot of a scatter chart has no name, and its values stand for it.
 */
export function name(scene: Scene.Scene, key?: Key): void {
  const { series, shapes, sources } = scene
  for (const source of sources) {
    const [, , entries, , , data = scene.data, every = entries] = source
    for (const entry of every) {
      const { field, series: place, slot } = entry
      // A line and bars can show one field.
      entry.id ??= [
        `${field} ${series[place]?.name} ${slot === undefined}`,
        `${rowOf(entry, source, data, key)}`,
      ]
      const shape = entry.shape && shapes[entry.shape - 1]
      if (shape) shape[4] = [entry]
    }
  }
  // An item at a fixed place explains the data, and no source holds it.
  for (const [, , , , entries = []] of shapes)
    for (const entry of entries)
      entry.id ??= [`${entry.kind} ${entry.mark}`, '']
}

/** Returns what tells the row of a value from the other rows. */
function rowOf(
  entry: Scene.Entry,
  source: Scene.Source,
  data: readonly Chart.Row[],
  key: Key | undefined,
): unknown {
  const { at, kind, place, row } = entry
  if (typeof key === 'function') return key(row, data.indexOf(row))
  if (key) return row[key]
  if (kind === 'dot') return JSON.stringify(row)

  const [base, values] = source
  const name = base.scale.name(base, at)
  if (!values.scale.isBand || !place) return name
  const [x, y] = place
  return `${name} ${values.scale.name(values, x === at ? y : x)}`
}

/**
 * What a shape shows. A line, a bar, and a point show values, and a label
 * writes one. A tick is a gridline or a label of an axis. The other shapes are
 * the card and the words beside the plot.
 */
export type Kind =
  | 'bar'
  | 'label'
  | 'line'
  | 'other'
  | 'point'
  | 'rule'
  | 'tick'

/**
 * A shape as numbers: the ones of its attributes, the boxes of its values, and
 * its opacity.
 */
export type Form = {
  /** Where the numbers would come to rest by their speed. */
  aim: readonly number[]
  /** The element on the page. A shape that no page shows has none. */
  readonly element?: SVGElement | undefined
  /** The values that it shows. */
  readonly entries: readonly Scene.Entry[]
  readonly keys: readonly string[]
  readonly kind: Kind
  /** No other shape of the drawing has this name. */
  readonly name: string
  /** The corners of a loop on its way. It still has corners without a row. */
  names?: readonly string[] | undefined
  /** The numbers on the page. */
  now: readonly number[]
  /** The element, or the nested document that cuts it. */
  readonly outer?: SVGElement | undefined
  readonly shape: Scene.Shape
  readonly tag: string
  /** The attributes with their numbers. */
  text: string
  /** The numbers without a motion. */
  readonly to: readonly number[]
  /**
   * Writes the numbers to the page, when they are no attributes, such as the
   * angles of a slice.
   */
  readonly write?:
    | ((element: Element, now: readonly number[]) => void)
    | undefined
}

const number = /-?[\d.]+(?:e-?\d+)?/g

/** Reads the place and the size of a shape. */
export function read(
  name: string,
  shape: Scene.Shape,
  outer?: SVGElement | undefined,
  kind: Kind = 'other',
  entries: readonly Scene.Entry[] = [],
): Form {
  const [tag, attributes] = shape
  const keys = Object.keys(attributes).filter((key) =>
    /^(.|.[xy\d]|width|height|transform)$/.test(key),
  )
  const text = keys.map((key) => attributes[key]).join('|')
  const to = [
    ...(text.match(number) ?? []).map(Number),
    ...entries.flatMap(({ box = [] }) => box),
    1,
  ]
  const isNested = outer?.tagName === 'svg' && tag !== 'svg'
  const element = isNested ? (outer.firstElementChild as SVGElement) : outer
  return {
    aim: to,
    element,
    entries,
    keys,
    kind,
    name,
    now: to,
    outer,
    shape,
    tag,
    text,
    to,
  }
}

/** Returns the text between the numbers of a shape. */
export function wordsOf(form: Form): readonly string[] {
  const { text } = form
  return text.split(number)
}

/** Returns the opacity of a shape. It is the last one of its numbers. */
export function shadeOf(numbers: readonly number[]): number {
  return numbers.at(-1) ?? 1
}

/** Returns whether the numbers of two shapes mean the same. */
export function isLike(a: Form, b?: Form): b is Form {
  return a.now.length === b?.now.length && `${wordsOf(a)}` === `${wordsOf(b)}`
}

/**
 * Writes the numbers of a shape to the page, and gives its values their boxes.
 */
export function put(form: Form, now: readonly number[]): void {
  const { element, entries, keys, text, write } = form
  if (!element) return
  if (write) return write(element, now)
  let i = 0
  // A function of an app can return a shorter line. A browser draws a path up
  // to its first NaN.
  const parts = text
    .replace(number, () => Numbers.px(now[i++] ?? NaN))
    .split('|')
  for (const [k, key] of keys.entries())
    element.setAttribute(key, parts[k] ?? '')
  for (const entry of entries)
    entry.box = now.slice(i, (i += 4)) as unknown as Scene.Rect
}

/** Returns the line inside the nested document that cuts it, or the shape. */
export function innerOf(shape: Scene.Shape): Scene.Shape {
  const [tag, , content] = shape
  const [inner = shape] = (
    tag === 'svg' ? content : []
  ) as readonly Scene.Shape[]
  return inner
}

/** Counts a name, and returns its number from 1. */
export function count(counts: Map<unknown, number>, name: unknown): number {
  const next = (counts.get(name) ?? 0) + 1
  counts.set(name, next)
  return next
}

/**
 * Reads the shapes of a scene. Two drawings name the same thing alike, also
 * when it moved.
 */
export function open(scene: Scene.Scene, picture?: Element): readonly Form[] {
  const {
    shapes,
    theme: { baseline, grid },
  } = scene
  const counts = new Map<unknown, number>()
  for (const [tag, , , , [entry, other] = []] of shapes)
    if (entry && !other && tag !== 'text') count(counts, entry.id?.[0])
  return shapes.map((outer, i) => {
    const given: Own = innerOf(outer)
    // A range hides some values of a line, and they can have no place.
    const entries = (outer[4] ?? []).filter(({ box }) => box)
    // The numbers of an own shape are the ones of the shape that it replaces.
    const shape = given.own?.base ?? given
    const [tag, { fill, stroke, style }, content] = shape
    const [entry, other] = entries
    let kind: Kind = tag === 'line' ? 'rule' : 'other'
    // Another theme gives the card another color, and it stays the card.
    let name: unknown = content ?? (tag === 'rect' || (stroke ?? fill))
    if (
      stroke === grid ||
      stroke === baseline ||
      `${style}`.includes('tabular')
    )
      kind = 'tick'
    if (entry) {
      const [line, row] = entry.id ?? []
      kind = kindOf(tag, entries)
      // The point at the end of a line marks the last value, and not one row.
      const isLast = !entry.shape && kind === 'point' && counts.get(line) === 1
      name = [line, other ? fill === 'none' : isLast || row]
    }
    const own = `${kind} ${name}`
    const element = picture?.children[i + 1] as SVGElement | undefined
    return {
      ...read(`${own} ${count(counts, own)}`, shape, element, kind, entries),
      shape: given,
    }
  })
}

/** Returns what a shape with values shows. */
function kindOf(tag: string, entries: readonly Scene.Entry[]): Kind {
  const [entry, other] = entries
  if (tag === 'text') return 'label'
  if (other) return 'line'
  return entry?.shape && entry.kind !== 'dot' ? 'bar' : 'point'
}

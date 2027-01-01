/**
 * @module Shapes with names and numbers, so that two drawings of a chart can
 * pair them.
 */
import type * as Chart from '../Chart.js'
import type * as Scene from '../Scene.js'
import type { Own } from './drawn.js'
import * as Numbers from './numbers.js'
import { entriesOf } from './scene.js'

/**
 * The field that names a row, or a function that does from the row and its
 * place in the data.
 */
export type Key = string | ((row: Chart.Row, index: number) => number | string)

/**
 * Names each value. Without `key`, the position on the base axis names a row. A
 * cell between names also has the one of the other axis. A dot of a scatter
 * chart has no name, and its values stand for it.
 */
export function name(scene: Scene.Scene, key?: Key): void {
  const { data: rows, series, shapes, sources } = scene
  for (const [
    base,
    values,
    entries,
    ,
    ,
    data = rows,
    every = entries,
  ] of sources)
    for (const entry of every) {
      if (entry.id) continue
      const { at, field, kind, place: spot, row, series: place, slot } = entry
      const own =
        typeof key === 'function' ? key(row, data.indexOf(row)) : row[key!]
      const { isBand, name: nameOf } = values.scale
      const other =
        isBand && spot
          ? ` ${nameOf(values, spot[0] === at ? spot[1] : spot[0])}`
          : ''
      const name =
        kind === 'dot' ? JSON.stringify(row) : base.scale.name(base, at) + other
      // A line and bars can show one field.
      entry.id = [
        `${field} ${series[place]?.name} ${slot === undefined}`,
        `${key ? own : name}`,
      ]
    }
  // An item at a fixed place explains the data, and no source holds it.
  for (const [, , , , entries = []] of shapes)
    for (const entry of entries)
      entry.id ??= [`${entry.kind} ${entry.mark}`, '']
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
  /** The element on the page. */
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
  kind: Kind = 'other',
  entries: readonly Scene.Entry[] = [],
  outer?: SVGElement,
): Form {
  const [tag, attributes] = shape
  const keys = Object.keys(attributes).filter((key) =>
    /^(.|.[xy\d]|width|height|transform)$/.test(key),
  )
  const text = keys.map((key) => attributes[key]).join('|')
  const to = [
    ...(text.match(number) ?? []).map(Number),
    ...entries.flatMap(({ box }) => box!),
    1,
  ]
  const isNested = outer?.tagName === 'svg' && tag !== 'svg'
  const element = isNested ? (outer.firstElementChild as SVGElement) : outer!
  return {
    aim: to,
    element,
    entries,
    keys,
    kind,
    name,
    now: to,
    outer: outer!,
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

/** Whether the numbers of two shapes mean the same. */
export function isLike(a: Form, b?: Form): b is Form {
  return a.now.length === b?.now.length && `${wordsOf(a)}` === `${wordsOf(b)}`
}

/**
 * Writes the numbers of a shape to the page, and gives its values their boxes.
 */
export function put(form: Form, now: readonly number[]): void {
  const { element, entries, keys, text, write } = form
  if (write) return write(element!, now)
  let i = 0
  const parts = text.replace(number, () => Numbers.px(now[i++]!)).split('|')
  for (const [k, key] of keys.entries()) element!.setAttribute(key, parts[k]!)
  for (const entry of entries)
    entry.box = now.slice(i, (i += 4)) as unknown as Scene.Rect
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
  for (const entry of entriesOf(scene))
    if (entry.shape) shapes[entry.shape - 1]![4] = [entry]
  const counts = new Map<string, number>()
  const count = (name: string) => {
    counts.set(name, (counts.get(name) ?? 0) + 1)
    return counts.get(name)
  }
  for (const [tag, , , , own] of shapes)
    if (own?.length === 1 && tag !== 'text') count(own[0]!.id![0])
  return shapes.map((outer, i) => {
    const [, , inside, , values = []] = outer
    // A range hides some values of a line, and they can have no place.
    const entries = values.filter(({ box }) => box)
    // A nested document cuts a line, and the line is inside it.
    const given: Own = outer[0] === 'svg' ? (inside![0] as Scene.Shape) : outer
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
      const { id: [line, row] = [], kind: item, shape } = entry
      const isBar = shape && item !== 'dot'
      kind = tag === 'text' ? 'label' : other ? 'line' : isBar ? 'bar' : 'point'
      // The point at the end of a line marks the last value, and not one row.
      const isLast = !shape && kind === 'point' && counts.get(line!) === 1
      name = [line, other ? fill === 'none' : isLast || row]
    }
    const own = `${kind} ${name}`
    const element = picture?.children[i + 1] as SVGElement
    return {
      ...read(`${own} ${count(own)}`, shape, kind, entries, element),
      shape: given,
    }
  })
}

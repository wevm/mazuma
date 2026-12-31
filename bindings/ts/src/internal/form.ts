/** @module Shapes of a picture as numbers. A motion changes the numbers, and writes them back. */
import type { Drawn } from '../chart.js'
import type { Moved, Point } from '../motion.js'
import type { Item } from '../scene.js'
import { set } from './dom.js'

/** What the numbers of a shape mean. */
export type Kind = 'box' | 'dot' | 'line' | 'outline' | 'slice' | 'text'

export type Form = {
  readonly element: Element
  /**
   * A box has x, y, width, and height. A dot has its center and its radius. A slice has its start
   * and end, its two radii, its center, its gap, and its corners. The others have the numbers of
   * their attributes.
   */
  readonly fields: readonly number[]
  readonly kind: Kind
  /** The name of each corner of a loop in motion. The loop still has corners without a row. */
  readonly names?: readonly string[] | undefined
  readonly put: (fields: readonly number[]) => void
  /** Writes the text of each attribute as the core wrote it. */
  readonly restore: () => void
  /** The text between the numbers of an outline. */
  readonly words: readonly string[]
}

/** The attributes with the place and the size of each element. */
const attributes: Readonly<Record<string, readonly string[]>> = {
  circle: ['cx', 'cy', 'r'],
  line: ['x1', 'y1', 'x2', 'y2'],
  path: ['d'],
  rect: ['x', 'y', 'width', 'height'],
  svg: ['height', 'viewBox'],
  text: ['x', 'y', 'transform'],
}

const number = /-?[\d.]+/g

export const round = (value: number) => Math.round(value * 100) / 100

/** Adds a rule to the style of an element. It returns what puts the old style back. */
export function dress(element: Element, rule: string): () => void {
  const style = element.getAttribute('style')
  set(element, { style: `${style ?? ''};${rule}` })
  return () => (style === null ? element.removeAttribute('style') : set(element, { style }))
}

/** Returns the numbers of an element, and what writes them back. */
export function read(element: Element, others: readonly string[] = []): Form {
  const names = [...(attributes[element.tagName] ?? []), ...others].filter((name) =>
    element.hasAttribute(name),
  )
  const kept = names.map((name) => element.getAttribute(name)!)
  const parts = kept.map((text) => ({ count: text.match(number)?.length ?? 0, text }))
  const words = kept.map((text) => text.split(number))
  const kinds: Readonly<Record<string, Kind>> = { circle: 'dot', line: 'line', rect: 'box' }
  return {
    element,
    fields: parts.flatMap(({ text }) => text.match(number)?.map(Number) ?? []),
    kind: kinds[element.tagName] ?? (element.tagName === 'text' ? 'text' : 'outline'),
    put(fields) {
      let at = 0
      names.forEach((name, i) => {
        const isSize = /^(height|r|stroke-width|width)$/.test(name)
        let text = words[i]![0]!
        for (const word of words[i]!.slice(1)) {
          const value = round(fields[at++]!)
          text += (isSize ? Math.max(value, 0) : value) + word
        }
        element.setAttribute(name, text)
      })
    },
    restore: () => names.forEach((name, i) => element.setAttribute(name, kept[i]!)),
    words: words.flat(),
  }
}

/** Returns a bar with round corners as a box. A short bar has smaller corners. */
function readBar(form: Form, end: string): Form {
  const { element, fields } = form
  const xs: number[] = []
  const ys: number[] = []
  // Each number of the outline belongs to a side of the box, or it is a radius or a flag.
  const roles: ('flag' | 'radius' | 'x' | 'y')[] = []
  // The outline starts at the top left corner, and it runs with the clock.
  const corners: number[] = []
  let corner = 0
  for (const [step] of element.getAttribute('d')!.matchAll(/[MLA][^MLAZ]*/g)) {
    if (step[0] === 'L') corner = (corner + 1) % 4
    if (step[0] === 'A') roles.push('radius', 'radius', 'flag', 'flag', 'flag')
    xs.push(fields[roles.length]!)
    ys.push(fields[roles.length + 1]!)
    corners[roles.length] = corner
    corners[roles.length + 1] = corner
    roles.push('x', 'y')
  }
  const [left, right] = [Math.min(...xs), Math.max(...xs)]
  const [top, low] = [Math.min(...ys), Math.max(...ys)]
  const radius = fields[roles.indexOf('radius')] ?? 0
  // The share of each side that the corners need. A bar without a free end is round at both ends.
  const isUpright = /^(top|bottom)$/.test(end)
  const isLevel = /^(left|right)$/.test(end)
  const room = isUpright ? [0, 1] : isLevel ? [1, 0] : [0.5, 0.5]
  return {
    ...form,
    fields: [left, top, right - left, low - top],
    kind: 'box',
    put([x, y, width, height]) {
      const [wide, high] = [Math.max(width!, 0), Math.max(height!, 0)]
      const space = Math.max(wide * room[0]!, high * room[1]!)
      const share = radius ? Math.min(1, space / radius) : 0
      form.put(
        fields.map((value, i) => {
          const own = corners[i]!
          const [isRight, isLow] = [own === 1 || own === 2, own > 1]
          if (roles[i] === 'x')
            return x! + (isRight ? wide : 0) + (value - (isRight ? right : left)) * share
          if (roles[i] === 'y')
            return y! + (isLow ? high : 0) + (value - (isLow ? low : top)) * share
          return roles[i] === 'radius' ? value * share : value
        }),
      )
    },
  }
}

/** Returns the outline of a symbol as a dot. */
function readSymbol(form: Form, x: number, y: number, radius: number): Form {
  return {
    ...form,
    fields: [x, y, radius],
    kind: 'dot',
    put([cx, cy, size]) {
      const share = Math.max(size!, 0) / (radius || 1)
      form.put(
        form.fields.map((value, i) => {
          return i % 2 ? cy! + (value - y) * share : cx! + (value - x) * share
        }),
      )
    },
  }
}

/** What draws the outlines of all slices at once. */
export type Wheel = (element: Element, fields: readonly number[]) => void

export declare namespace from {
  type Options = {
    /** Receives a shape that a function of an application draws. */
    readonly draw: (fields: readonly number[]) => void
    /** The gap of a slice, and the radius of its corners. */
    readonly edge?: readonly number[] | undefined
    readonly element: Element
    readonly item?: Item | undefined
    readonly wheel: Wheel
  }
}

/** Reads a shape of a picture. `item` is what the core says about a mark. */
export function from(options: from.Options): Form {
  const { draw, edge = [0, 0], item, wheel } = options
  // A nested document cuts a line at the edge of the plot. The line is inside it.
  const isNested = options.element.tagName === 'svg' && item !== undefined
  const element = isNested ? options.element.firstElementChild! : options.element
  if (item && element.tagName === 'g') {
    const kind = kindOf(item)
    const fields = encode(kind, { ...item, points: 'd' in item ? toPoints(item.d) : [] } as Moved)
    // The points of the tooltip follow the outline, and the shape of the application does not.
    const restore = () => 'd' in item && element.setAttribute('d', item.d)
    return { element, fields: [...fields, ...(kind === 'slice' ? edge : [])], kind, put: draw,
      restore, words: 'd' in item ? item.d.split(number) : [] }
  }
  // The amount of a link is the width of its line.
  const form = read(element, item?.type === 'link' ? ['stroke-width'] : [])
  if (item?.type === 'bar' && element.tagName === 'path') return readBar(form, item.end)
  if (item?.type === 'dot' && element.tagName === 'path')
    return readSymbol(form, item.x, item.y, item.diameter / 2)
  if (item?.type !== 'slice') return form
  const fields = [...encode('slice', item as Moved), ...edge]
  return { ...form, fields, kind: 'slice', put: (fields) => wheel(element, fields) }
}

function kindOf(item: Item): Kind {
  if ('height' in item && 'width' in item) return 'box'
  if (item.type === 'dot' || item.type === 'line' || item.type === 'slice') return item.type
  return 'outline'
}

const toPoints = (d: string): readonly Point[] => pair(d.match(number)?.map(Number) ?? [])

const pair = (numbers: readonly number[]): readonly Point[] =>
  Array.from({ length: numbers.length >> 1 }, (_, i) => [numbers[i * 2]!, numbers[i * 2 + 1]!])

/** Turns a shape of a function into numbers. */
export function encode(kind: Kind, moved: Moved): number[] {
  const own = moved as unknown as Record<string, number>
  const pick = (...names: string[]) => names.map((name) => own[name] ?? 0)
  if (kind === 'box') return pick('x', 'y', 'width', 'height')
  if (kind === 'dot') return [own['x']!, own['y']!, own['diameter']! / 2]
  if (kind === 'line') return pick('x1', 'y1', 'x2', 'y2')
  if (kind === 'slice') return pick('start', 'end', 'inner', 'outer', 'x', 'y')
  return [...(moved.points ?? []).flat(), ...(moved.type === 'link' ? [moved.width] : [])]
}

/** Turns numbers into a shape for a function. */
export function describe(form: Form, fields: readonly number[], drawn: Drawn): Moved {
  const name = (...names: string[]) =>
    ({ ...drawn, ...Object.fromEntries(names.map((name, i) => [name, fields[i]])) }) as Moved
  if (form.kind === 'box') return name('x', 'y', 'width', 'height')
  if (form.kind === 'dot') return { ...name('x', 'y'), diameter: fields[2]! * 2 } as Moved
  if (form.kind === 'line') return name('x1', 'y1', 'x2', 'y2')
  if (form.kind === 'slice') return name('start', 'end', 'inner', 'outer', 'x', 'y')
  const d = form.words.reduce((text, word, i) => text + round(fields[i - 1] ?? 0) + word)
  return { ...drawn, d, points: pair(fields) } as Moved
}

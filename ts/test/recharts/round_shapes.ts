// Pairs the shapes of a recorded round example with the shapes that Sanguine
// draws.

import * as Outline from './outline.js'
import type { Shape } from './round_charts.js'

type Mark = {
  readonly outline: Outline.Outline
  /** The width of a link. Its outline is the line in its middle. */
  readonly width?: number | undefined
}

/** Shapes that show no value, or that the application of the example draws. */
const ignored = [
  // Recharts draws a line to each label. Sanguine draws one when a label moves
  // away.
  'pie-label-line',
  // These lines lie on the outermost ring and on the first spoke.
  'polar-angle-axis',
  'polar-radius-axis',
  // An arrow marks a branch that a click opens.
  'polygon < layer < layer treemap',
  // The application draws the needle. `recordedNeedle` returns where it points.
  'active-shape < layer pie-sector',
]

const isClear = (paint = 'none') =>
  paint === 'none' || /^rgba\(.*, 0\)$/.test(paint)

/**
 * Removes the copies of a mark. A mark repeats when it shows several labels.
 */
function unique(marks: readonly Mark[]): readonly Mark[] {
  const seen = new Set<string>()
  return marks.filter((mark) => {
    const key = JSON.stringify(mark)
    return !seen.has(key) && seen.add(key)
  })
}

/**
 * Returns the outline of a shape, or `undefined` for a shape that shows
 * nothing.
 */
function outlineOf(shape: Shape): Outline.Outline | undefined {
  const { circle, d, fill, line, of, rect, stroke } = shape
  if (shape.text !== undefined || (isClear(fill) && isClear(stroke)))
    return undefined
  if (!of.startsWith('sector') && ignored.some((name) => of.includes(name)))
    return undefined
  // The rectangle of the root is the plot.
  if (/^(rectangle < )?layer < (layer < )?layer treemap-depth-0$/.test(of))
    return undefined
  if (circle) return (circle[2] ?? 0) > 0.5 ? Outline.circle(circle) : undefined
  if (line) return Outline.segment(line)
  // A gap can take the whole width of a node, and then nothing shows.
  if (rect)
    return Math.min(...rect.slice(2)) > 0 ? Outline.rectangle(rect) : undefined
  if (!d) return undefined
  const outline = Outline.read(d)
  const [first = [0, 0]] = outline
  // The ring of a zero has no size.
  const isFar = (point: Outline.Point) =>
    Math.hypot(point[0] - first[0], point[1] - first[1]) >= 0.5
  return outline.some(isFar) ? outline : undefined
}

/** Returns the marks that Recharts drew. */
export function recorded(shapes: readonly Shape[]): readonly Mark[] {
  const marks = shapes.flatMap((shape): Mark[] => {
    const outline = outlineOf(shape)
    const { of, stroke_width: width } = shape
    if (!outline) return []
    return [
      of.includes('sankey-link') ? { outline, width: width ?? 1 } : { outline },
    ]
  })
  return unique(marks)
}

/** Returns the shapes that show a value, in the order of the drawing. */
export function valuesOf(shapes: readonly Shape[]): readonly Shape[] {
  const isFrame = ({ of }: Shape) => /grid|background|axis/.test(of)
  return shapes.filter((shape) => !isFrame(shape) && outlineOf(shape))
}

/**
 * Returns the line from the center of a needle to its tip, or `undefined`
 * without a needle.
 */
export function recordedNeedle(
  shapes: readonly Shape[],
): Outline.Outline | undefined {
  const needle = shapes.find(
    ({ d, of }) => of.startsWith('layer active-shape') && d,
  )
  const { d = '', transform = '' }: Partial<Shape> = needle ?? {}
  const [x = 0, y = 0, length = 0] = (d.match(/-?[\d.]+/g) ?? []).map(Number)
  const [a = 0, b = 0] = (transform.match(/-?[\d.]+(?=[,)])/g) ?? []).map(
    Number,
  )
  return needle && Outline.segment([x, y, x + length * a, y + length * b])
}

/** Reads the marks back from an SVG. The first rectangle is the card. */
export function read(svg: string): readonly Mark[] {
  const tags = [...svg.matchAll(/<(rect|path|circle|line)([^>]*)>/g)]
  const marks = tags.map(([, tag, rest = '']): Mark => {
    const attribute = (name: string) =>
      new RegExp(` ${name}="([^"]*)"`).exec(rest)?.[1] ?? ''
    const all = (...names: string[]) =>
      names.map((name) => Number(attribute(name)))
    if (tag === 'circle')
      return { outline: Outline.circle(all('cx', 'cy', 'r')) }
    if (tag === 'line')
      return { outline: Outline.segment(all('x1', 'y1', 'x2', 'y2')) }
    if (tag === 'rect')
      return { outline: Outline.rectangle(all('x', 'y', 'width', 'height')) }
    const d = attribute('d')
    const isLink = attribute('fill') === 'none' && /^M[^C]*C[^C]*$/.test(d)
    const outline = Outline.read(d)
    return isLink
      ? { outline, width: Number(attribute('stroke-width')) }
      : { outline }
  })
  return unique(marks.slice(1))
}

function distance(a: Mark, b: Mark): number {
  if ((a.width === undefined) !== (b.width === undefined))
    return Number.POSITIVE_INFINITY
  const width = Math.abs((a.width ?? 0) - (b.width ?? 0))
  return Math.max(width, Outline.distance(a.outline, b.outline))
}

/**
 * Pairs each mark with the nearest one that is still free. `missed` holds
 * distances in pixels.
 */
export function match(
  wanted: readonly Mark[],
  drawn: readonly Mark[],
  limit: number,
) {
  const free = [...drawn]
  const missed = wanted.flatMap((mark) => {
    const all = free.map((other) => distance(mark, other))
    const least = Math.min(...all)
    if (least > limit) return [least]
    free.splice(all.indexOf(least), 1)
    return []
  })
  return { extra: free, missed }
}

type Words = { readonly text: string; readonly x: number; readonly y: number }

/**
 * Returns the labels of marks that Recharts wrote, with the point that they
 * hang from. A label on a curve has no such point. The labels of trees and the
 * second line of a flow have other words here.
 */
export function recordedWords(shapes: readonly Shape[]): readonly Words[] {
  return shapes.flatMap(({ at, of, text }) => {
    const isLabel = /^text (label|pie-label-text|custom)|^layer( <|$)/.test(of)
    const isNode = of.endsWith('sankey-nodes') && !/^[\d.]+k$/.test(text ?? '')
    if (!(isLabel || isNode) || !at || !text || of.includes('treemap'))
      return []
    return [{ text, x: at[0], y: at[1] }]
  })
}

/**
 * Reads the labels back from an SVG. A label hangs from its middle, from its
 * top, or from its bottom. Capitals reach 0.7 of the size, so each label has
 * three entries.
 */
export function readWords(svg: string): readonly Words[] {
  const texts = svg.matchAll(
    /<text x="([^"]*)" y="([^"]*)" font-size="([^"]*)"[^>]*>([^<]*)</g,
  )
  return [...texts].flatMap(([, x, y, size, text = '']) =>
    [0, 0.35, 0.7].map((share) => ({
      text,
      x: Number(x),
      y: Number(y) - Number(size) * share,
    })),
  )
}

/** Returns the distance from a label to the nearest one with the same text. */
export function nearestWord(word: Words, drawn: readonly Words[]): number {
  const same = drawn.filter(({ text }) => text === word.text)
  const reach = ({ x, y }: Words) =>
    Math.max(Math.abs(x - word.x), Math.abs(y - word.y))
  return Math.min(...same.map(reach))
}

// Reads the shapes of a drawing and of a recording, and pairs them.

import { type Chart, kinds, type Mark } from './convert.js'

export type Shape = {
  readonly kind: 'bar' | 'dot' | 'path' | 'rule'
  readonly numbers: readonly number[]
}

function numbersOf(text: string): number[] {
  return (text.match(/-?\d+(\.\d+)?(e-?\d+)?/g) ?? []).map(Number)
}

/** Reads the shapes back from the SVG. The first rectangle is the card. */
export function read(svg: string): Shape[] {
  const shapes: Shape[] = []
  for (const [, tag, rest] of svg.matchAll(
    /<(rect|path|circle|line)([^>]*)>/g,
  )) {
    const attribute = (name: string) =>
      rest?.match(new RegExp(` ${name}="([^"]*)"`))?.[1] ?? ''
    const all = (...names: string[]) =>
      names.map((name) => Number(attribute(name)))
    if (tag === 'circle')
      shapes.push({ kind: 'dot', numbers: all('cx', 'cy', 'r') })
    if (tag === 'line')
      shapes.push({ kind: 'rule', numbers: all('x1', 'y1', 'x2', 'y2') })
    if (tag === 'rect') {
      const [x = 0, y = 0, width = 0, height = 0] = all(
        'x',
        'y',
        'width',
        'height',
      )
      shapes.push({ kind: 'bar', numbers: [x, y, x + width, y + height] })
    }
    if (tag !== 'path') continue
    const d = attribute('d')
    const isBar =
      attribute('fill') !== 'none' && /^M[^MLC]*(L[^MLC]*){4}Z$/.test(d)
    const numbers = numbersOf(d)
    const [x1 = 0, y1 = 0, , , x2 = 0, y2 = 0] = numbers
    if (isBar) shapes.push({ kind: 'bar', numbers: [x1, y1, x2, y2] })
    else shapes.push({ kind: 'path', numbers })
  }
  return shapes.slice(1).map(order)
}

/** Sorts the two ends of a line, because its direction does not show. */
function order(shape: Shape): Shape {
  const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = shape.numbers
  if (shape.kind !== 'rule' || x1 < x2 || (x1 === x2 && y1 <= y2)) return shape
  return { kind: 'rule', numbers: [x2, y2, x1, y1] }
}

/** Returns the shapes that Recharts drew for one mark. */
function expected(mark: Mark): Shape[] {
  const geometry = mark.geometry as Record<string, number> | undefined
  if (mark.kind === 'referenceLine' && geometry)
    return [
      {
        kind: 'rule',
        numbers: ['x1', 'y1', 'x2', 'y2'].map((key) => geometry[key] ?? 0),
      },
    ]
  if (mark.kind === 'error')
    return mark.segments!.flatMap(({ x1, x2, y1, y2 }) => {
      // The ends of an error bar without a width have no length.
      const isPoint = x1 === x2 && y1 === y2
      return isPoint ? [] : [{ kind: 'rule', numbers: [x1, y1, x2, y2] }]
    })
  if (mark.kind === 'referenceDot' && geometry)
    return [
      {
        kind: 'dot',
        numbers: ['cx', 'cy', 'r'].map((key) => geometry[key] ?? 0),
      },
    ]
  if (mark.kind === 'referenceArea') {
    const box = mark.geometry?.['box'] as Record<string, number>
    const [x = 0, y = 0, width = 0, height = 0] = [
      'x',
      'y',
      'width',
      'height',
    ].map((k) => box[k])
    return [{ kind: 'bar', numbers: [x, y, x + width, y + height] }]
  }
  if (mark.kind === 'bar')
    return (mark.rects ?? []).map((rect) => {
      const [x, y] = [rect.x + rect.width, rect.y + rect.height]
      const numbers = [
        Math.min(x, rect.x),
        Math.min(y, rect.y),
        Math.max(x, rect.x),
        Math.max(y, rect.y),
      ]
      return { kind: 'bar', numbers }
    })
  if (mark.kind === 'scatter')
    return (mark.points ?? []).flatMap((point) => {
      if (!point || point.y === undefined) return []
      const radius = Math.sqrt((point.size ?? 64) / Math.PI)
      return [{ kind: 'dot', numbers: [point.x ?? 0, point.y, radius] }]
    })
  const paths = [mark.path, mark.line, mark.baseLinePath]
  return paths.flatMap((d) =>
    d ? [{ kind: 'path' as const, numbers: numbersOf(d) }] : [],
  )
}

function distance(a: Shape, b: Shape): number {
  if (a.kind !== b.kind || a.numbers.length !== b.numbers.length)
    return Number.POSITIVE_INFINITY
  return Math.max(
    0,
    ...a.numbers.map((number, i) => Math.abs(number - (b.numbers[i] ?? 0))),
  )
}

/** Returns the shapes that Recharts drew for a chart. */
export function recorded(chart: Chart): readonly Shape[] {
  return chart.marks
    .filter((mark) => kinds.includes(mark.kind))
    .flatMap(expected)
    .map(order)
}

/**
 * Pairs each shape with the nearest one that is still free, up to a distance in
 * pixels.
 */
export function match(
  wanted: readonly Shape[],
  found: readonly Shape[],
  limit: number,
) {
  const free = [...found]
  const distances = wanted.map((shape) => {
    const all = free.map((other) => distance(shape, other))
    const least = Math.min(...all)
    if (least <= limit) free.splice(all.indexOf(least), 1)
    return least
  })
  return {
    extra: free.length,
    missed: distances.filter((distance) => distance > limit),
  }
}

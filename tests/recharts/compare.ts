// Draws the charts of Recharts with Sanguine, and compares the position of every mark.
// Run `bun tests/recharts/compare.ts`. Add a part of a name to see only those charts.

import * as fs from 'node:fs'
import * as path from 'node:path'
import { type Chart, convert, kinds, type Mark } from './convert.js'

const root = path.join(import.meta.dir, '../..')
// The largest distance between two marks, in pixels.
const limit = 1

// Differences that remain, with the number of shapes that they concern.
const known: Readonly<Record<string, { readonly count: number; readonly reason: string }>> = {
  ReferenceLine__ReferenceLinePositionExample: {
    count: 2,
    reason: 'a rule on a name lies in the middle, never at the start or the end of its band',
  },
}

type Golden = { readonly charts: readonly Chart[]; readonly name: string }
type Shape = { readonly kind: 'bar' | 'dot' | 'path' | 'rule'; readonly numbers: readonly number[] }

function draw(chart: unknown): string {
  const binary = path.join(root, 'dist/sanguine')
  const input = Buffer.from(JSON.stringify(chart))
  const result = Bun.spawnSync([binary, 'draw', '-', '--appearance', 'light'], { stdin: input })
  if (result.exitCode !== 0) throw new Error(result.stdout.toString() + result.stderr.toString())
  return result.stdout.toString()
}

function numbersOf(text: string): number[] {
  return (text.match(/-?\d+(\.\d+)?(e-?\d+)?/g) ?? []).map(Number)
}

/** Reads the shapes back from the SVG. The first rectangle is the card. */
function read(svg: string): Shape[] {
  const shapes: Shape[] = []
  for (const [, tag, rest] of svg.matchAll(/<(rect|path|circle|line)([^>]*)>/g)) {
    const attribute = (name: string) => rest?.match(new RegExp(` ${name}="([^"]*)"`))?.[1] ?? ''
    const all = (...names: string[]) => names.map((name) => Number(attribute(name)))
    if (tag === 'circle') shapes.push({ kind: 'dot', numbers: all('cx', 'cy', 'r') })
    if (tag === 'line') shapes.push({ kind: 'rule', numbers: all('x1', 'y1', 'x2', 'y2') })
    if (tag === 'rect') {
      const [x = 0, y = 0, width = 0, height = 0] = all('x', 'y', 'width', 'height')
      shapes.push({ kind: 'bar', numbers: [x, y, x + width, y + height] })
    }
    if (tag !== 'path') continue
    const d = attribute('d')
    const isBar = attribute('fill') !== 'none' && /^M[^MLC]*(L[^MLC]*){4}Z$/.test(d)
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
    return [{ kind: 'rule', numbers: ['x1', 'y1', 'x2', 'y2'].map((key) => geometry[key] ?? 0) }]
  if (mark.kind === 'referenceDot' && geometry)
    return [{ kind: 'dot', numbers: ['cx', 'cy', 'r'].map((key) => geometry[key] ?? 0) }]
  if (mark.kind === 'referenceArea') {
    const box = mark.geometry?.['box'] as Record<string, number>
    const [x = 0, y = 0, width = 0, height = 0] = ['x', 'y', 'width', 'height'].map((k) => box[k])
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
  return paths.flatMap((d) => (d ? [{ kind: 'path' as const, numbers: numbersOf(d) }] : []))
}

function distance(a: Shape, b: Shape): number {
  if (a.kind !== b.kind || a.numbers.length !== b.numbers.length) return Number.POSITIVE_INFINITY
  return Math.max(0, ...a.numbers.map((number, i) => Math.abs(number - (b.numbers[i] ?? 0))))
}

/** Pairs each shape with the nearest one that is still free. */
function match(wanted: readonly Shape[], found: readonly Shape[]) {
  const free = [...found]
  const distances = wanted.map((shape) => {
    const all = free.map((other) => distance(shape, other))
    const least = Math.min(...all)
    if (least <= limit) free.splice(all.indexOf(least), 1)
    return least
  })
  return { distances, extra: free.length }
}

const filter = process.argv[2] ?? ''
const folder = path.join(import.meta.dir, 'golden')
let failures = 0
let total = 0
let farthest = 0
for (const file of fs.readdirSync(folder).sort()) {
  if (!file.includes(filter)) continue
  const golden: Golden = JSON.parse(fs.readFileSync(path.join(folder, file), 'utf8'))
  const problems: string[] = []
  const allowed = known[path.basename(file, '.json')]
  let count = 0
  for (const [index, chart] of golden.charts.entries())
    try {
      const wanted = chart.marks
        .filter((mark) => kinds.includes(mark.kind))
        .flatMap(expected)
        .map(order)
      if (wanted.length === 0) continue
      const { distances, extra } = match(wanted, read(draw(convert(chart))))
      count += wanted.length
      const missed = distances.filter((distance) => distance > limit)
      farthest = Math.max(farthest, ...distances.filter((distance) => distance <= limit))
      if (allowed && missed.length === allowed.count && extra === allowed.count) {
        console.log(`known: ${allowed.reason}`)
        continue
      }
      if (missed.length > 0) {
        const most = Math.max(...missed).toFixed(2)
        const share = `${missed.length} of ${wanted.length}`
        problems.push(`chart ${index}: ${share} are off, by up to ${most} px`)
      }
      if (extra > 0) problems.push(`chart ${index}: ${extra} shapes have no partner`)
    } catch (error) {
      problems.push(`chart ${index}: ${error instanceof Error ? error.message.trim() : error}`)
    }
  total += count
  if (problems.length > 0) failures += 1
  console.log(`${problems.length > 0 ? 'FAIL' : 'ok'} ${path.basename(file, '.json')} ${count}`)
  for (const problem of problems) console.log(`  ${problem}`)
}
console.log(
  `${total} shapes, ${failures} failures, the farthest match is ${farthest.toFixed(2)} px away.`,
)
process.exit(failures > 0 ? 1 : 0)

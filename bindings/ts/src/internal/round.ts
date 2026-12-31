/**
 * Points at charts without straight axes. A page loads this module with its first round chart, so
 * the other charts do not carry it.
 * @module
 */
import type { Chart, Mark } from '../chart.js'
import type { Reading } from './data.js'
import { clamp, mark, set } from './dom.js'
import { findRoom, findShapes, neighbor } from './room.js'
import { readings, type Stage, scale, stop } from './stage.js'
import { nearest, type Target, toDrawing } from './target.js'

type Vector = readonly [x: number, y: number]

const wheel = (stage: Stage) => stage.data.round!

/** Returns a point of the drawing, seen from the center of the circle. */
function toVector(stage: Stage, x: number, y: number): Vector {
  const [cx, cy] = wheel(stage).center
  return [x - cx, y - cy]
}

/** Finds the stop that a pointer means. A place between the shapes means the nearest one. */
export function fromPoint(stage: Stage, event: MouseEvent): Target {
  const { stops } = stage.data
  const { aim } = wheel(stage)
  const [x, y] = toDrawing(stage, event)
  const shapes = findShapes(stage, event.clientX, event.clientY)
  const far = ([, , , , left, top]: Reading) => Math.hypot(left - x, top - y)

  if (aim === 'shape') {
    const found = shapes.map((shape) => stops.findIndex((s) => s[4][0]![6] === shape))
    const near = () => nearest(stops, (s) => far(s[4][0]!))
    const at = found.find((place) => place >= 0) ?? near()
    stage.root.style.cursor = findDoor({ ...stage, at }, event) ? 'pointer' : ''
    return [at, null]
  }
  const [dx, dy] = toVector(stage, x, y)
  const size = Math.hypot(dx, dy) || 1
  const at = nearest(stops, (s) => {
    const [sx, sy] = toVector(stage, s[0], s[1])
    const length = Math.hypot(sx, sy) || 1
    // The angle with the largest cosine is the nearest one.
    return aim === 'radius' ? Math.abs(length - size) : -(dx * sx + dy * sy) / length
  })
  const values = stops[at]![4]
  if (values.length < 2) return [at, null]
  const hit = values.findIndex((value) => shapes.includes(value[6]))
  return [at, hit >= 0 ? hit : nearest(values, far)]
}

/** Returns where a key leads, or `undefined` for another key. */
export function fromKey(stage: Stage, key: string): Target | undefined {
  const { at, data, row } = stage
  const last = data.stops.length - 1
  const step = (more: string, less: string) => (key === more ? 1 : key === less ? -1 : 0)
  const dx = step('ArrowRight', 'ArrowLeft')
  const dy = step('ArrowDown', 'ArrowUp')
  const edge = step('End', 'Home')
  if (!dx && !dy && !edge) return undefined
  if (edge) return [edge > 0 ? last : 0, null]
  if (at === null) return [0, null]
  if (!data.shared) {
    if (!wheel(stage).chain) return [neighbor(stage, dx, dy), null]
    if (wheel(stage).rings) return [turn(stage, at, dx, dy), null]
    // Slices follow each other around the circle, and the last one meets the first one.
    return [(at + dx + dy + last + 1) % (last + 1), null]
  }
  const end = readings(stage).length - 1
  if (dy && end > 0) return [at, clamp((row ?? (dy > 0 ? -1 : end + 1)) + dy, 0, end)]
  const next = (at + dx + dy + last + 1) % (last + 1)
  const most = data.stops[next]![4].length - 1
  return [next, row === null || !most ? null : Math.min(row, most)]
}

/** Moves around a ring with the level arrows, and to another ring with the upright ones. */
function turn(stage: Stage, at: number, dx: number, dy: number): number {
  const { stops } = stage.data
  const { rings = [] } = wheel(stage)
  const firsts = rings.map((_, i) => rings.slice(0, i).reduce((sum, count) => sum + count, 0))
  const own = firsts.findLastIndex((first) => first <= at)
  if (dx) return firsts[own]! + ((at - firsts[own]! + dx + rings[own]!) % rings[own]!)
  const next = clamp(own + dy, 0, rings.length - 1)
  if (next === own) return at
  // The next ring answers with the slice at the same angle.
  const toAngle = ([x, y]: readonly [number, number, ...unknown[]]) => {
    const [left, top] = toVector(stage, x, y)
    return Math.atan2(top, left)
  }
  const angle = toAngle(stops[at]!)
  const others = stops.slice(firsts[next], firsts[next]! + rings[next]!)
  return firsts[next]! + nearest(others, (stop) => -Math.cos(toAngle(stop) - angle))
}

/** Returns the goal for the active stop: the end of the cursor, and the corner of the panel. */
export function find(stage: Stage): readonly number[] {
  const { data, panel } = stage
  const { center } = wheel(stage)
  const [x, y] = stop(stage)
  const k = scale(stage)
  const reach = center[2]
  let end: Vector = [x, y]
  if (reach) {
    const [dx, dy] = toVector(stage, x, y)
    const share = reach / (Math.hypot(dx, dy) || 1)
    end = [center[0] + dx * share, center[1] + dy * share]
  }
  // The panel lies outside a circle. Without one, it lies on the side with more space.
  const isRight = reach ? end[0] >= center[0] : end[0] < data.size[0] / 2
  const side = end[0] * k + (isRight ? 14 : -14 - panel.offsetWidth)
  const outside = [side, end[1] * k - panel.offsetHeight / 2] as const
  return [...end, ...findRoom(stage, isRight, reach ? outside : undefined)]
}

/** Adds the labels of the active shape above it, and a point for each value without a shape. */
export function lift(stage: Stage): void {
  const { data, lifted, points, svg } = stage
  const active = readings(stage).map((value) => svg.children[value[6]] as SVGGeometryElement)
  const place = svg.createSVGPoint()
  // The copies have the font of the drawing, which is not the font of the page.
  set(lifted, { 'font-family': svg.getAttribute('font-family')! })
  if (!data.veil)
    for (const { style } of lifted.children as unknown as SVGElement[]) {
      // A copy would cover the labels, so its line alone shows it. A point covers the cursor.
      if (data.cursor !== 'rule') style.fill = 'none'
    }
  else
    for (const text of svg.querySelectorAll<SVGTextElement>(':scope>text')) {
      const box = text.getBBox()
      place.x = Number(text.getAttribute('x'))
      place.y = box.y + box.height / 2
      if (text.getAttribute('text-anchor') !== 'middle') continue
      if (active.some((shape, i) => readings(stage)[i]![6] && shape.isPointInFill?.(place)))
        lifted.append(text.cloneNode(true))
    }
  if (wheel(stage).aim === 'shape') return
  for (const [series, , , , x, y, shape] of readings(stage)) {
    const own = data.series[series]
    if (shape || !own) continue
    mark(points, own[1], own[2])
    set(points.lastElementChild!, { transform: `translate(${x},${y})` })
  }
}

/** Draws the cursor and the panel at one position of their way. */
export function paint(stage: Stage, position: readonly number[]): void {
  const { data, line, panel } = stage
  const [x, y, left, top] = position
  const [cx, cy] = wheel(stage).center
  panel.style.transform = `translate(${left}px,${top}px)`
  set(line, { d: data.cursor === 'rule' ? `M${cx} ${cy}L${x} ${y}` : '' })
}

/** Opens the branch of a tree that an event means, and returns whether there is one. */
export function open(stage: Stage, event: Event): boolean {
  const page = stage.options?.page
  if (event instanceof KeyboardEvent && !/^(Enter|Backspace)$/.test(event.key)) return false
  const root = findDoor(stage, event)
  if (!page?.chart || !root) return false
  const place = wheel(stage).mark
  const chart: Chart = typeof page.chart === 'string' ? JSON.parse(page.chart) : page.chart
  const marks = chart.marks.map((own, i) => (i === place ? ({ ...own, root } as Mark) : own))
  page.chart = { ...chart, marks }
  page.draw().catch(reportError)
  return true
}

/** Returns the branch that a click opens, or `undefined` when it opens none. */
function findDoor(stage: Stage, event: Event): readonly number[] | undefined {
  const { at, data } = stage
  const { branches, doors = [] } = wheel(stage)
  // A picture without its chart cannot draw a branch.
  if (!branches || !stage.options?.page?.chart) return undefined
  if (event instanceof MouseEvent) {
    const [x, y] = toDrawing(stage, event)
    const door = doors.find(([box]) => {
      const [left, top, width, height] = box
      return x >= left && x <= left + width && y >= top && y <= top + height
    })
    if (door) return door[1]
    // A name above the marks is no part of them.
    if (y < data.plot[1]) return undefined
  } else if ((event as KeyboardEvent).key === 'Backspace') return doors.at(-1)?.[1]
  const way = at === null ? undefined : branches[at]
  return way?.length ? way : undefined
}

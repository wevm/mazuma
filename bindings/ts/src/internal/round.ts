/**
 * Points at charts without straight axes. A page loads this module with its first round chart, so
 * the other charts do not carry it.
 * @module
 */
import type { Chart, Mark } from '../chart.js'
import type { Reading } from './data.js'
import { clamp, mark, set } from './dom.js'
import { readings, type Stage, scale, stop } from './stage.js'
import type { Target } from './target.js'

type Vector = readonly [x: number, y: number]

const wheel = (stage: Stage) => stage.data.round!

/** Returns a point of the drawing, seen from the center of the circle. */
function toVector(stage: Stage, x: number, y: number): Vector {
  const [cx, cy] = wheel(stage).center
  return [x - cx, y - cy]
}

/** Returns the pixels of the drawing below a pointer. */
function toDrawing(stage: Stage, event: MouseEvent): Vector {
  const box = stage.svg.getBoundingClientRect()
  const k = stage.data.size[0] / box.width
  return [(event.clientX - box.left) * k, (event.clientY - box.top) * k]
}

function nearest(count: number, measure: (index: number) => number): number {
  let best = 0
  for (let i = 1; i < count; i++) if (measure(i) < measure(best)) best = i
  return best
}

/** Returns the places of the shapes below a pointer, the topmost one first. */
function findShapes(stage: Stage, event: MouseEvent): readonly number[] {
  const { svg } = stage
  const host = svg.getRootNode() as Document
  const places = [...svg.children]
  return host.elementsFromPoint(event.clientX, event.clientY).flatMap((element) => {
    let shape: Element | null = element
    while (shape && shape.parentElement !== (svg as Element)) shape = shape.parentElement
    return shape ? [places.indexOf(shape)] : []
  })
}

/** Finds the stop that a pointer means. A place between the shapes means the nearest one. */
export function fromPoint(stage: Stage, event: MouseEvent): Target {
  const { stops } = stage.data
  const { aim } = wheel(stage)
  const [x, y] = toDrawing(stage, event)
  const shapes = findShapes(stage, event)
  const far = ([, , , , left, top]: Reading) => Math.hypot(left - x, top - y)

  if (aim === 'shape') {
    const found = shapes.map((shape) => stops.findIndex((s) => s[4][0]![6] === shape))
    const near = () => nearest(stops.length, (i) => far(stops[i]![4][0]!))
    const at = found.find((place) => place >= 0) ?? near()
    stage.root.style.cursor = findDoor({ ...stage, at }, event) ? 'pointer' : ''
    return [at, null]
  }
  const [dx, dy] = toVector(stage, x, y)
  const size = Math.hypot(dx, dy) || 1
  const at = nearest(stops.length, (i) => {
    const [sx, sy] = toVector(stage, stops[i]![0], stops[i]![1])
    const length = Math.hypot(sx, sy) || 1
    // The angle with the largest cosine is the nearest one.
    return aim === 'radius' ? Math.abs(length - size) : -(dx * sx + dy * sy) / length
  })
  const values = stops[at]![4]
  if (values.length < 2) return [at, null]
  const hit = values.findIndex((value) => shapes.includes(value[6]))
  return [at, hit >= 0 ? hit : nearest(values.length, (i) => far(values[i]!))]
}

/** Returns the next shape in one direction. A near shape aside is better than a far one ahead. */
function neighbor(stage: Stage, dx: number, dy: number): number {
  const { stops } = stage.data
  const [x, y] = stop(stage)
  const measure = (i: number) => {
    const [sx, sy] = [stops[i]![0] - x, stops[i]![1] - y]
    const ahead = sx * dx + sy * dy
    return ahead > 0.5 ? ahead + Math.abs(sx * dy + sy * dx) * 4 : 1e9
  }
  const best = nearest(stops.length, measure)
  return measure(best) < 1e9 ? best : stage.at!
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
    // Slices follow each other around the circle, and the last one meets the first one.
    return [(at + dx + dy + last + 1) % (last + 1), null]
  }
  const end = readings(stage).length - 1
  if (dy && end > 0) return [at, clamp((row ?? (dy > 0 ? -1 : end + 1)) + dy, 0, end)]
  const next = (at + dx + dy + last + 1) % (last + 1)
  const most = data.stops[next]![4].length - 1
  return [next, row === null || !most ? null : Math.min(row, most)]
}

/** Returns the goal for the active stop: the end of the cursor, and the corner of the panel. */
export function find(stage: Stage): readonly number[] {
  const { data, panel, root } = stage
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
  const { offsetHeight, offsetWidth } = panel
  // The panel lies outside a circle. Without one, it lies on the side with more space.
  const isRight = reach ? end[0] >= center[0] : end[0] < data.size[0] / 2
  const side = end[0] * k + (isRight ? 14 : -14 - offsetWidth)
  const left = clamp(side, 0, root.clientWidth - offsetWidth)
  let top = end[1] * k - offsetHeight / 2
  // A narrow chart has no space beside the shape, so the panel lies above it or below it.
  const covered = readings(stage).filter(
    (value) => left < value[4] * k + 8 && left + offsetWidth > value[4] * k - 8,
  )
  if (covered.length > 0) {
    const heights = covered.map((value) => value[5] * k)
    const above = Math.min(...heights) - offsetHeight - 24
    top = above >= 0 ? above : Math.max(...heights) + 24
  }
  return [...end, left, clamp(top, 0, root.clientHeight - offsetHeight)]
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
      // The rules of a dark page are stronger than the color of the ring.
      style.stroke = 'var(--sg-label)'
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
  const onOpen = stage.options?.onOpen
  if (event instanceof KeyboardEvent && !/^(Enter|Backspace)$/.test(event.key)) return false
  const root = onOpen && findDoor(stage, event)
  if (!root) return false
  const place = wheel(stage).mark
  onOpen((chart) => {
    const { marks, ...rest } = typeof chart === 'string' ? (JSON.parse(chart) as Chart) : chart
    return { ...rest, marks: marks.map((own, i) => (i === place ? { ...own, root } as Mark : own)) }
  })
  return true
}

/** Returns the branch that a click opens, or `undefined` when it opens none. */
function findDoor(stage: Stage, event: Event): readonly number[] | undefined {
  const { at, data } = stage
  const { branches, doors = [] } = wheel(stage)
  if (!branches || !stage.options?.onOpen) return undefined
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

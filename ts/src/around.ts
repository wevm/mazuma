/** @module A tooltip for charts without straight axes: pies, radars, rings, trees, and flows. */
import * as Numbers from './internal/numbers.js'
import { nearest, shapesAt } from './internal/pointer.js'
import { neighbor, roomOf } from './internal/room.js'
import type { Cursor } from './cursors.js'
import type { Reading, Round, Scene, Stop } from './internal/types.js'
import type { Board, Mode } from './mode.js'

type Vector = readonly [x: number, y: number]

const roundOf = ({ round }: Scene): Round => round!

/** Returns a point of the drawing, seen from the center of the circle. */
const toVector = ({ center: [cx, cy] }: Round, x: number, y: number): Vector => [x - cx, y - cy]

/** Moves around a ring with the level arrows, and to another ring with the upright ones. */
function turn(round: Round, at: number, across: number, down: number): number {
  const { rings = [], stops } = round
  const firsts = rings.map((_, i) => rings.slice(0, i).reduce((sum, count) => sum + count, 0))
  const own = firsts.findLastIndex((first) => first <= at)
  const first = firsts[own]!
  if (across) return first + ((at - first + across + rings[own]!) % rings[own]!)
  const next = Numbers.clamp(own + down, 0, rings.length - 1)
  if (next === own) return at
  // The next ring answers with the slice at the same angle.
  const angleOf = ({ x, y }: Stop) => {
    const [left, top] = toVector(round, x, y)
    return Math.atan2(top, left)
  }
  const angle = angleOf(stops[at]!)
  const others = stops.slice(firsts[next], firsts[next]! + rings[next]!)
  return firsts[next]! + nearest(others, (stop) => -Math.cos(angleOf(stop) - angle))
}

/** Draws a line from the center to the rim. */
const spoke: Cursor = ({ scene, x, y }) => {
  const [x1, y1] = roundOf(scene).center
  const { baseline, sizes } = scene.theme
  const width = sizes?.hover?.line ?? 1.5
  return ['line', { x1, y1, x2: x, y2: y, 'stroke-width': width, stroke: baseline }]
}

/** Adds the labels of the active shapes above their copies. */
function lift({ copies, stage: { root, scene } }: Board, readings: readonly Reading[]): void {
  const picture = root.lastElementChild as SVGSVGElement
  const shapes = readings.flatMap(({ shape }) =>
    shape ? [picture.children[shape] as SVGGeometryElement] : [],
  )
  // A copy would cover the labels of a chart without a veil, so its line alone shows it.
  const { hasRule, hasVeil } = roundOf(scene)
  if (!hasVeil && !hasRule)
    for (const { style } of copies.children as unknown as SVGElement[]) style.fill = 'none'
  if (!hasVeil) return
  const place = picture.createSVGPoint()
  for (const text of picture.querySelectorAll<SVGTextElement>(':scope>text')) {
    const { height, y } = text.getBBox()
    place.x = Number(text.getAttribute('x'))
    place.y = y + height / 2
    const isInside = shapes.some((shape) => shape.isPointInFill?.(place))
    if (text.getAttribute('text-anchor') === 'middle' && isInside)
      copies.append(text.cloneNode(true))
  }
}

/** Returns a value of a radar with the dot that the chart draws for it. */
function onDot({ shapes }: Scene, reading: Reading): Reading {
  const { line, series, x, y } = reading
  const at = shapes.findIndex(([, , , , entries = []]) => {
    const [own, more] = entries
    return !more && own?.series === series && own?.box?.[0] === x && own.box[1] === y
  })
  return line === 0 && at >= 0 ? { ...reading, line: undefined, shape: at + 1 } : reading
}

/** Finds the slice, the angle, the ring, or the node that a pointer means. */
export const around: Mode = {
  aim({ stage, stops }, [x, y], event) {
    const round = roundOf(stage.scene)
    const { aim, isShared } = round
    const shapes = shapesAt(stage, event)
    const far = (own: Vector) => Math.hypot(own[0] - x, own[1] - y)
    const isOn = ({ shape }: Reading) => !!shape && shapes.includes(shape)
    if (aim === 'shape') {
      const top = shapes
        .map((at) => stops.findIndex((stop) => stop.read().readings[0]!.shape === at))
        .find((at) => at >= 0)
      return [top ?? nearest(stops, (stop) => far([stop.x, stop.y]))]
    }
    const [dx, dy] = toVector(round, x, y)
    const size = Math.hypot(dx, dy) || 1
    const at = nearest(stops, (stop) => {
      const [sx, sy] = toVector(round, stop.x, stop.y)
      const length = Math.hypot(sx, sy) || 1
      // The angle with the largest cosine is the nearest one.
      return aim === 'radius' ? Math.abs(length - size) : -(dx * sx + dy * sy) / length
    })
    const { readings } = stops[at]?.read() ?? { readings: [] }
    if (!isShared || !readings[1]) return [at]
    const hit = readings.findIndex(isOn)
    return [at, hit >= 0 ? hit : nearest(readings, (own) => far([own.x, own.y]))]
  },
  lift,
  place(board, stop, readings) {
    const { stage: { scene }, surface: { offsetHeight, offsetWidth } } = board
    const { center: [cx, cy, reach] } = roundOf(scene)
    let [x, y] = [stop.x, stop.y]
    if (reach) {
      const share = reach / (Math.hypot(x - cx, y - cy) || 1)
      ;[x, y] = [cx + (x - cx) * share, cy + (y - cy) * share]
    }
    // The panel lies outside a circle. Without one, it lies on the side with more space.
    const isRight = reach ? x >= cx : x < scene.width / 2
    const beside: Vector = [x + (isRight ? 14 : -14 - offsetWidth), y - offsetHeight / 2]
    return [x, y, ...roomOf(board, stop, readings, isRight, reach ? beside : undefined)]
  },
  signOf: (scene) => (roundOf(scene).hasRule ? spoke : undefined),
  step({ stage: { scene }, stops, target: [at, row] }, key) {
    const round = roundOf(scene)
    const last = stops.length - 1
    const step = (more: string, less: string) => (key === more ? 1 : key === less ? -1 : 0)
    const across = step('ArrowRight', 'ArrowLeft')
    const down = step('ArrowDown', 'ArrowUp')
    const edge = step('End', 'Home')
    if (!across && !down && !edge) return undefined
    if (edge) return [edge > 0 ? last : 0]
    if (at < 0) return [0]
    if (!round.isShared) {
      if (!round.isChain) return [neighbor(stops, at, across, down)]
      if (round.rings) return [turn(round, at, across, down)]
    }
    const countOf = (at: number) => stops[at]!.read().readings.length - 1
    const end = countOf(at)
    if (round.isShared && down && end > 0)
      return [at, Numbers.clamp((row ?? (down > 0 ? -1 : end + 1)) + down, 0, end)]
    // The positions follow each other around the circle, and the last one meets the first one.
    const next = (at + across + down + last + 1) % (last + 1)
    const most = countOf(next)
    const isRow = round.isShared && row !== undefined && most
    return [next, isRow ? Math.min(row, most) : undefined]
  },
  stops: (scene) =>
    roundOf(scene).stops.map((stop) => ({
      ...stop,
      read() {
        const told = stop.read()
        return { ...told, readings: told.readings.map((own) => onDot(scene, own)) }
      },
    })),
}

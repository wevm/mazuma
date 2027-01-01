/** @module How a panel answers a pointer and the keys. */
import type * as Chart from './Chart.js'
import * as Cursor from './Cursor.js'
import type * as Scene from './Scene.js'
import * as Numbers from './internal/numbers.js'
import { nearest, shapesAt } from './internal/pointer.js'
import type { Place } from './internal/pointer.js'
import { neighbor, roomOf } from './internal/room.js'
import * as Stops from './internal/stops.js'
import * as Track from './internal/track.js'

/** The place of a position, and of one of its values. -1 is no position. */
export type Target = readonly [index: number, row?: number | undefined]

/** The parts of a panel, and what it shows. */
export type Board = {
  /** The copies of the active marks. They lie above the veil. */
  readonly copies: SVGElement
  /** The points of the active values on their lines. */
  readonly dots: SVGElement
  /** The texts that a callout hides. */
  hidden: readonly SVGElement[]
  /** Whether the panel lies above the plot. It then never covers the data. */
  isCallout: boolean
  /** What lies between the picture and the panel. */
  readonly layer: SVGElement
  readonly mode: Mode
  readonly options: Stops.Options
  /** The active values with a point. */
  points: readonly Scene.Reading[]
  readonly sign: SVGElement
  readonly stage: Chart.Stage
  stops: readonly Scene.Stop[]
  readonly surface: HTMLElement
  target: Target
  readonly veil: SVGElement
}

/** The end of the sign, and the corner of the panel, in pixels. */
export type Goal = readonly [x: number, y: number, left: number, top: number]

/** How a pointer and a key find a position, and where the panel lies. */
export type Mode = {
  /** Returns the position that a pointer means. */
  readonly aim: (
    board: Board,
    at: readonly [x: number, y: number],
    event: Place,
  ) => Target
  /**
   * Whether each position holds several values, and its points lie on their
   * lines.
   */
  readonly isShared?: boolean | undefined
  /** Adds more to the copies of the active marks. */
  readonly lift?:
    | ((board: Board, readings: readonly Scene.Reading[]) => void)
    | undefined
  readonly place: (
    board: Board,
    stop: Scene.Stop,
    readings: readonly Scene.Reading[],
  ) => Goal
  /** Returns the usual sign of a chart. */
  readonly signOf?:
    | ((
        scene: Scene.Scene,
        stops: readonly Scene.Stop[],
      ) => Cursor.Cursor | undefined)
    | undefined
  /**
   * Returns where a key leads. Without it, the keys follow the positions and
   * their values.
   */
  readonly step?:
    | ((board: Board, key: string) => Target | undefined)
    | undefined
  readonly stops: (
    scene: Scene.Scene,
    options: Stops.Options,
  ) => readonly Scene.Stop[]
}

type Vector = readonly [x: number, y: number]

/** Draws a line from the center to the rim. */
const spoke: Cursor.Cursor = ({ scene, x, y }) => {
  const [x1, y1] = roundOf(scene).center
  const { baseline, sizes } = scene.theme
  const width = sizes?.hover?.line ?? 1.5
  return [
    'line',
    { x1, y1, x2: x, y2: y, 'stroke-width': width, stroke: baseline },
  ]
}

/** Finds the slice, the angle, the ring, or the node that a pointer means. */
export const around: Mode = {
  aim({ stage, stops }, [x, y], event) {
    const round = roundOf(stage.scene)
    const { aim, isShared } = round
    const shapes = shapesAt(stage, event)
    const far = (own: Vector) => Math.hypot(own[0] - x, own[1] - y)
    const isOn = ({ shape }: Scene.Reading) => !!shape && shapes.includes(shape)
    if (aim === 'shape') {
      const top = shapes
        .map((at) =>
          stops.findIndex((stop) => stop.read().readings[0]!.shape === at),
        )
        .find((at) => at >= 0)
      return [top ?? nearest(stops, (stop) => far([stop.x, stop.y]))]
    }
    const [dx, dy] = toVector(round, x, y)
    const size = Math.hypot(dx, dy) || 1
    const at = nearest(stops, (stop) => {
      const [sx, sy] = toVector(round, stop.x, stop.y)
      const length = Math.hypot(sx, sy) || 1
      // The angle with the largest cosine is the nearest one.
      return aim === 'radius'
        ? Math.abs(length - size)
        : -(dx * sx + dy * sy) / length
    })
    const { readings } = stops[at]?.read() ?? { readings: [] }
    if (!isShared || !readings[1]) return [at]
    const hit = readings.findIndex(isOn)
    return [
      at,
      hit >= 0 ? hit : nearest(readings, (own) => far([own.x, own.y])),
    ]
  },
  lift,
  place(board, stop, readings) {
    const {
      stage: { scene },
      surface: { offsetHeight, offsetWidth },
    } = board
    const {
      center: [cx, cy, reach],
    } = roundOf(scene)
    let [x, y] = [stop.x, stop.y]
    if (reach) {
      const share = reach / (Math.hypot(x - cx, y - cy) || 1)
      ;[x, y] = [cx + (x - cx) * share, cy + (y - cy) * share]
    }
    // The panel lies outside a circle. Without one, it lies on the side with
    // more space.
    const isRight = reach ? x >= cx : x < scene.width / 2
    const beside: Vector = [
      x + (isRight ? 14 : -14 - offsetWidth),
      y - offsetHeight / 2,
    ]
    return [
      x,
      y,
      ...roomOf(board, stop, readings, isRight, reach ? beside : undefined),
    ]
  },
  signOf: (scene) => (roundOf(scene).hasRule ? spoke : undefined),
  step({ stage: { scene }, stops, target: [at, row] }, key) {
    const round = roundOf(scene)
    const last = stops.length - 1
    const step = (more: string, less: string) =>
      key === more ? 1 : key === less ? -1 : 0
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
      return [
        at,
        Numbers.clamp((row ?? (down > 0 ? -1 : end + 1)) + down, 0, end),
      ]
    // The positions follow each other around the circle, and the last one meets
    // the first one.
    const next = (at + across + down + last + 1) % (last + 1)
    const most = countOf(next)
    const isRow = round.isShared && row !== undefined && most
    return [next, isRow ? Math.min(row, most) : undefined]
  },
  stops: (scene) => roundOf(scene).stops,
}

export const shared: Mode = {
  aim(
    {
      stage: {
        scene: { isLevel },
      },
      stops,
    },
    [x, y],
  ) {
    const at = nearest(stops, (stop) =>
      Math.abs(isLevel ? stop.y - y : stop.x - x),
    )
    const { readings } = stops[at]?.read() ?? { readings: [] }
    return [
      at,
      readings[1] && nearest(readings, (own) => distance(own, x, y, isLevel)),
    ]
  },
  isShared: true,
  place({ isCallout, stage: { root, scene }, surface }, { x, y }, readings) {
    const {
      isLevel,
      plot: [left, top, across, down],
    } = scene
    const { offsetHeight: high, offsetWidth: wide } = surface
    const edge = root.clientWidth - wide
    const right = isLevel ? Math.max(...readings.map((own) => own.x)) : x
    const upper = isLevel ? y : Math.min(...readings.map((own) => own.y))
    if (isCallout)
      return [
        right,
        upper,
        Numbers.clamp(right - wide / 2, 0, edge),
        top - high - 8,
      ]

    // A label can lie right after a level bar. The panel then covers all of it,
    // and not a part.
    const half = isLevel ? 4 : 12 + Track.bandOf(Stops.baseOf(scene, {})!) * 0.4
    const away = Stops.isVeiled(scene) ? half : 12
    const isRight = isLevel || x < left + across / 2
    const low = Math.max(top, top + down - high)
    return [
      right,
      upper,
      Numbers.clamp(right + (isRight ? away : -away - wide), 0, edge),
      Numbers.clamp(isLevel ? upper - high / 2 : upper - 12, top, low),
    ]
  },
  signOf,
  stops: Stops.stopsOf,
}

/**
 * Makes a position of each mark. The nearest one answers a pointer at any place
 * of the chart.
 */
export const single: Mode = {
  aim(board, [x, y], event) {
    const { stage, stops } = board
    // When marks lie on each other, a reader sees the one on top.
    const top = shapesAt(stage, event).find((at) =>
      stops.some(({ shape }) => shape === at),
    )
    const found = stops.findIndex(
      ({ shape }) => top !== undefined && shape === top,
    )
    const far = (stop: Scene.Stop) => distance(stop, x, y, stage.scene.isLevel)
    return [found < 0 ? nearest(stops, far) : found]
  },
  place(board, stop, readings) {
    const {
      plot: [left, , across],
    } = board.stage.scene
    return [
      stop.x,
      stop.y,
      ...roomOf(board, stop, readings, stop.x < left + across / 2),
    ]
  },
  step({ stops, target: [at] }, key) {
    const last = stops.length - 1
    const step = (more: string, less: string) =>
      key === more ? 1 : key === less ? -1 : 0
    const across = step('ArrowRight', 'ArrowLeft')
    const down = step('ArrowDown', 'ArrowUp')
    const page = step('PageDown', 'PageUp')
    const edge = step('End', 'Home')
    if (!across && !down && !page && !edge) return undefined
    if (edge) return [edge > 0 ? last : 0]
    if (at < 0) return [0]
    return [
      page
        ? Numbers.clamp(at + page, 0, last)
        : neighbor(stops, at, across, down),
    ]
  },
  stops(scene, { formats }) {
    const isLevel = Stops.isUpright(scene, Stops.baseOf(scene, {}))
    return Stops.list(scene, formats)
      .map((found) => {
        const {
          entry: { kind },
          read,
          title,
        } = found
        const tell = () => ({ readings: [read()], title: title() })
        return {
          ...found,
          read: kind === 'dot' ? () => readDot(scene, found) : tell,
        }
      })
      .sort((a, b) => a.along - b.along || (isLevel ? a.x - b.x : a.y - b.y))
  },
}

function roundOf(scene: Scene.Scene): Scene.Round {
  const { round } = scene
  return round!
}

/** Returns a point of the drawing, seen from the center of the circle. */
function toVector(round: Scene.Round, x: number, y: number): Vector {
  const {
    center: [cx, cy],
  } = round
  return [x - cx, y - cy]
}

/**
 * Moves around a ring with the level arrows, and to another ring with the
 * upright ones.
 */
function turn(
  round: Scene.Round,
  at: number,
  across: number,
  down: number,
): number {
  const { rings = [], stops } = round
  const firsts = rings.map((_, i) =>
    rings.slice(0, i).reduce((sum, count) => sum + count, 0),
  )
  const own = firsts.findLastIndex((first) => first <= at)
  const first = firsts[own]!
  if (across) return first + ((at - first + across + rings[own]!) % rings[own]!)
  const next = Numbers.clamp(own + down, 0, rings.length - 1)
  if (next === own) return at
  // The next ring answers with the slice at the same angle.
  const angleOf = ({ x, y }: Scene.Stop) => {
    const [left, top] = toVector(round, x, y)
    return Math.atan2(top, left)
  }
  const angle = angleOf(stops[at]!)
  const others = stops.slice(firsts[next], firsts[next]! + rings[next]!)
  return (
    firsts[next]! + nearest(others, (stop) => -Math.cos(angleOf(stop) - angle))
  )
}

/** Adds the labels of the active shapes above their copies. */
function lift(board: Board, readings: readonly Scene.Reading[]): void {
  const {
    copies,
    stage: { root, scene },
  } = board
  const picture = root.lastElementChild as SVGSVGElement
  const shapes = readings.flatMap(({ shape }) =>
    shape ? [picture.children[shape] as SVGGeometryElement] : [],
  )
  // A copy would cover the labels of a chart without a veil, so its line alone
  // shows it.
  const { hasRule, hasVeil } = roundOf(scene)
  if (!hasVeil && !hasRule)
    for (const { style } of copies.children as unknown as SVGElement[])
      style.fill = 'none'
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

/**
 * Returns how far a value is from a place. The base axis counts first for a
 * box.
 */
function distance(
  reading: Pick<Scene.Reading, 'box' | 'x' | 'y'>,
  left: number,
  top: number,
  isLevel?: boolean,
): number {
  const { box, x, y } = reading
  if (!box) return Math.hypot(x - left, y - top)
  const across = Math.max(box[0] - left, left - box[0] - box[2], 0)
  const down = Math.max(box[1] - top, top - box[1] - box[3], 0)
  return isLevel ? across + down * 1e4 : across * 1e4 + down
}

/**
 * Returns the usual sign of a chart. A rule would cut a bar in two, so a band
 * marks it.
 */
function signOf(
  scene: Scene.Scene,
  stops: readonly Scene.Stop[],
): Cursor.Cursor | undefined {
  const { isLevel, sources } = scene
  const hasLines = !Stops.isVeiled(scene)
  if (hasLines && sources.some(Stops.hasBars)) return Cursor.band
  // Bars show their position alone, but a single value above the plot needs a
  // line to its bar.
  const isSingle = !isLevel && stops.every(({ count }) => count! < 2)
  return hasLines || isSingle ? Cursor.line : undefined
}

/** Returns the values of a dot: its place on both axes, and its size. */
function readDot(scene: Scene.Scene, found: Stops.Found) {
  const { series } = scene
  const {
    entry,
    isLevel,
    read,
    source: [base, values],
  } = found
  const { fields, place, size } = entry
  const { shape, ...reading } = read()
  const tracks = isLevel ? [values, base] : [base, values]
  const readings: Scene.Reading[] = tracks.map((track, i) => ({
    ...reading,
    name: track.extra?.title?.text ?? fields![i]!,
    // The values of one dot share its shape, and the first one names it.
    shape: i ? undefined : shape,
    text: Stops.wordOf(track, place![i]!),
  }))
  if (size !== undefined)
    readings.push({
      ...readings[1]!,
      name: fields![2]!,
      text: Numbers.plain(size),
      value: size,
    })
  return { readings, title: (series[1] && series[entry.series]?.name) || '' }
}

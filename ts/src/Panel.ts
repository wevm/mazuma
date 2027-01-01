/**
 * @module A tooltip with the colors, the sum, and the signs of the values at a
 * position.
 */
import type * as Chart from './Chart.js'
import type * as Cursor from './Cursor.js'
import * as Mode from './Mode.js'
import type * as Scene from './Scene.js'
import type * as Target from './Target.js'
import type * as Trigger from './Trigger.js'
import { make } from './internal/dom.js'
import { placeOf, shapeOf } from './internal/pointer.js'
import { sizeOf } from './internal/sizes.js'
import { spring } from './internal/spring.js'
import * as Stops from './internal/stops.js'
import { colorOf, dress, sampleOf, write } from './internal/surface.js'
import { trail } from './internal/trail.js'

/**
 * Shows the values at a position in a panel that glides from place to place. It
 * has the colors of the series, and the sum of a stack.
 *
 * @example
 * ```ts
 * import { Chart, Marks, Parts } from 'mazuma'
 *
 * Chart.mount(document.body, {
 *   data: [
 *     { month: 'Jan', online: 412, store: 230 },
 *     { month: 'Feb', online: 389, store: 251 },
 *   ],
 *   marks: [Marks.bar({ x: 'month', y: ['online', 'store'] })],
 *   parts: [Parts.panel(), Parts.keys()],
 * })
 * // A pointer on 'Feb' shows 'online 389' and 'store 251'.
 * ```
 *
 * @example
 * ### Own Content
 *
 * `content` returns an element or a text in place of the values.
 *
 * ```ts
 * import { Chart, Marks, Parts } from 'mazuma'
 *
 * Chart.mount(document.body, {
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [Marks.bar({ x: 'month', y: 'revenue' })],
 *   parts: [
 *     Parts.panel({
 *       content: ({ item, title }) => `${title}: ${item.value / 1000}K`,
 *     }),
 *   ],
 * })
 * // A pointer on 'Jan' shows 'Jan: 41.2K'.
 * ```
 *
 * @param options - What the panel shows, where it lies, and what moves it.
 * @returns A part for `parts` of a chart. It comes first.
 */
export function create(options: create.Options = {}): Chart.Part {
  return (stage) => {
    const { content, cursor, mode = Mode.shared, place, trigger } = options
    const board = open(stage, mode, options)
    const pointer = listen(board, options)
    const { layer, surface } = board
    /** The row that is active from the start. */
    let first = options.active
    let active: Chart.Active | undefined
    let draw: Cursor.Cursor | false | undefined
    let words = ''
    /** Where the sign and the panel go, and where they are. */
    let goal: readonly number[] = []
    let now: readonly number[] = []
    const move = spring((at) => paint(board, (now = at) as Mode.Goal, draw))

    stage.active = () => active
    stage.step = mode.step && ((key) => mode.step?.(board, key))
    stage.select = (...target) => {
      if (!pointer.isMoving) pointer.event = undefined
      // A pointer moves many times above one value.
      if (words && `${target}` === `${board.target}`) return words
      board.target = known(board, target)
      for (const { style } of board.hidden) style.opacity = ''
      const stop = board.stops[target[0]]
      active = stop && describe(board, stop)
      words = active ? wordsOf(active) : ''
      if (stop && active) {
        const [x, y, left, top] = show(board, stop, active, content)
        goal = [x, y, ...(place ?? [left, top])]
        move(goal, secondsOf(board, pointer.isMoving))
      }
      // A closed panel can glide on over another picture, without its lines.
      else board.points = []
      layer.style.opacity = surface.style.opacity = stop ? '1' : '0'
      return words
    }

    stage.follow = (seconds) => {
      const stop = board.stops[board.target[0]]
      if (!stop) return
      const { readings } = stop.read()
      lift(board, readings)
      if (seconds) move(goal, seconds)
      else paint(board, now as Mode.Goal, draw)
    }

    const { destroy } = stage
    stage.destroy = () => {
      // No frame of the spring looks for the picture after the end.
      if (now[0] !== undefined) move(now, 0)
      destroy()
    }

    return () => {
      const [index, row] = board.target
      const { event } = pointer
      const usual = renew(board)
      draw = cursor ?? usual
      words = ''
      const isFirst = (stop: Scene.Stop) =>
        stop.read().readings.some(({ row }) => row === first)
      if (first !== undefined) stage.select?.(board.stops.findIndex(isFirst))
      // New marks move under a pointer that stays, so the nearest one can be
      // another.
      else if (event && index >= 0 && !trigger) pointer.follow(event)
      else stage.select?.(board.stops[index] ? index : -1, row)
      first = undefined
    }
  }
}

export declare namespace create {
  type Options = Stops.Options & {
    /** The row that is active from the start, from 0. */
    readonly active?: number | undefined
    /**
     * Returns own content for the panel. Without it, the panel names each
     * value.
     */
    readonly content?: ((active: Chart.Active) => Node | string) | undefined
    /**
     * The sign at the position. `false` hides it. Without it, the marks decide.
     */
    readonly cursor?: Cursor.Cursor | false | undefined
    /**
     * How the panel finds a position. `Mode.single` answers with one mark at a
     * time, for dots and cells. `Mode.around` is the one for a chart without
     * straight axes: another mode shows the same values there, and its panel
     * can cover the active mark and its label.
     * @default Mode.shared
     */
    readonly mode?: Mode.Mode | undefined
    /**
     * The top left corner of the panel in pixels. Without it, the panel follows
     * the marks.
     */
    readonly place?: readonly [left: number, top: number] | undefined
    /** What answers a pointer. Without it, the whole card does. */
    readonly target?: Target.Reach | undefined
    /**
     * `Trigger.click` opens the panel with a click. Without it, the panel
     * follows the pointer.
     */
    readonly trigger?: Trigger.Trigger | undefined
  }
}

/** Adds the elements of a panel. They stay for each new drawing. */
function open(
  stage: Chart.Stage,
  mode: Mode.Mode,
  options: Stops.Options,
): Mode.Board {
  const { root } = stage
  const [layer, veil, sign, copies, dots] = ['svg', 'g', 'g', 'g', 'g'].map(
    (name) => make([name, {}]),
  ) as [SVGElement, SVGElement, SVGElement, SVGElement, SVGElement]
  layer.append(veil, sign, copies, dots)
  const surface = document.createElement('div')
  root.style.cssText = 'position:relative;touch-action:pan-y;user-select:none'
  root.prepend(layer, surface)
  return {
    copies,
    dots,
    hidden: [],
    isCallout: false,
    layer,
    mode,
    options,
    points: [],
    sign,
    stage,
    stops: [],
    surface,
    target: [-1],
    veil,
  }
}

/** The pointer above a panel. */
type Pointer = {
  /** Its last event, until a key or an application chooses a position. */
  event: PointerEvent | undefined
  /** Moves the panel to what an event means. */
  readonly follow: (event: PointerEvent) => void
  /** Whether the pointer chooses the position at this moment. */
  isMoving: boolean
}

/** Lets a pointer choose the position, until the chart leaves its element. */
function listen(board: Mode.Board, options: create.Options): Pointer {
  const { mode, stage } = board
  const { target, trigger } = options
  const { destroy, root } = stage
  const pointer: Pointer = {
    event: undefined,
    follow(event) {
      pointer.event = event
      const isInside = !target || target(stage, event)
      const found: Mode.Target = isInside
        ? mode.aim(board, placeOf(stage, event), event)
        : [-1]
      pointer.isMoving = true
      stage.select?.(...(trigger?.(event, board.target, found) ?? found))
      pointer.isMoving = false
    },
    isMoving: false,
  }
  const leave = () => stage.select?.(-1)
  root.onpointermove = root.onpointerdown = pointer.follow
  root.onpointercancel = leave
  // A finger leaves the screen, and the value stays to read it. The one of a
  // click stays too.
  root.onpointerleave = ({ pointerType }) => {
    if (pointerType !== 'touch' && !trigger) leave()
  }
  // The window sees no element of a shadow tree, but it receives the same
  // event.
  const press = (event: PointerEvent) => {
    if (event !== pointer.event) leave()
  }
  addEventListener('pointerdown', press)
  stage.destroy = () => {
    removeEventListener('pointerdown', press)
    destroy()
  }
  return pointer
}

/**
 * Leaves out a value that a position does not have. New data can have fewer
 * values than before.
 */
function known(board: Mode.Board, target: Mode.Target): Mode.Target {
  const [index, row = 0] = target
  return board.stops[index]?.read().readings[row] ? target : [index]
}

/** Returns the time of the way to a new position. A hidden panel jumps. */
function secondsOf(board: Mode.Board, isPointer: boolean): number {
  const { stage, surface } = board
  const isStill = matchMedia('(prefers-reduced-motion:reduce)').matches
  if (isStill || getComputedStyle(surface).opacity === '0') return 0
  const { key, pointer } = sizeOf(stage.scene, 'motion')
  return isPointer ? pointer : key
}

/** Reads a new drawing, and returns its usual sign. */
function renew(board: Mode.Board): Cursor.Cursor | undefined {
  const { mode, options, stage, veil } = board
  const { scene } = stage
  const stops = (board.stops = stage.stops = mode.stops(scene, options))
  stage.positions = stops.map(({ at }) => at)
  const isVeiled = scene.round ? scene.round.hasVeil : Stops.isVeiled(scene)
  const [x, y, width, height] = Stops.veilOf(scene)
  const paint = {
    fill: scene.theme.background,
    opacity: sizeOf(scene, 'hover').veil,
  }
  veil.replaceChildren(
    ...(isVeiled ? [make(['rect', { x, y, width, height, ...paint }])] : []),
  )
  // The space above the plot holds three values, and no sum.
  const isShort = stops.every(
    ({ count = Infinity, hasTotal }) => count < 4 && !hasTotal,
  )
  const room = stops.some(({ count = Infinity }) => count > 1) ? 78 : 62
  board.isCallout =
    !!mode.isShared && !scene.isLevel && isShort && scene.plot[1] > room
  dress(board)
  return mode.signOf?.(scene, stops)
}

/** Describes a position for an application. */
function describe(
  board: Mode.Board,
  stop: Scene.Stop,
): Chart.Active | undefined {
  const {
    stage: { scene },
    target: [index, row],
  } = board
  const { readings, title, total } = stop.read()
  const items = readings.map(
    ({ box: _, line: __, name, shape: ___, ...own }) => {
      const { fill, name: usual = '' } = scene.series[own.series ?? -1] ?? {}
      return { ...own, color: fill ? colorOf(fill) : '', name: name ?? usual }
    },
  )
  const item = items[row ?? 0]
  if (!item) return undefined
  return {
    index,
    item,
    items,
    row,
    title,
    total,
    x: stop.x,
    y: stop.y,
  }
}

/** Returns the words for a reader who does not see the panel. */
function wordsOf(active: Chart.Active): string {
  const { item, items, row, title } = active
  return [
    title,
    ...(row === undefined ? items : [item]).map(({ name, text }) =>
      items[1] ? `${name} ${text}` : text,
    ),
  ].join(', ')
}

/** Writes the content, and returns where the panel goes. */
function show(
  board: Mode.Board,
  stop: Scene.Stop,
  active: Chart.Active,
  content: create.Options['content'],
): Mode.Goal {
  const { mode, stage, surface } = board
  const { readings } = stop.read()
  const fill = () =>
    content
      ? surface.replaceChildren(content(active))
      : write(board, active, readings)
  fill()
  if (board.isCallout && surface.offsetWidth > stage.root.clientWidth) {
    board.isCallout = false
    dress(board)
    fill()
  }
  lift(board, readings)
  const goal = mode.place(board, stop, readings)
  const [, , left, top] = goal
  if (board.isCallout)
    board.hidden = clear(stage, left, left + surface.offsetWidth, top)
  return goal
}

/** Copies the active marks above the veil, and adds a point for each line. */
function lift(board: Mode.Board, readings: readonly Scene.Reading[]): void {
  const {
    copies,
    dots,
    mode,
    stage,
    target: [, row],
    veil,
  } = board
  const { scene } = stage
  const {
    series,
    theme: { background, label },
  } = scene
  const { dim, line } = sizeOf(scene, 'hover')
  copies.replaceChildren(
    ...readings.flatMap(({ shape }, i) => {
      const copy =
        shape && (shapeOf(stage, shape)?.cloneNode(true) as SVGElement)
      if (!copy) return []
      const { style } = copy
      // The window over marks that move belongs to the picture.
      copy.removeAttribute('clip-path')
      if (!veil.firstChild) {
        style.stroke = colorOf(label)
        style.strokeWidth = `${line}px`
      } else if (row !== undefined && row !== i) style.opacity = `${dim}`
      return [copy]
    }),
  )
  const ring = {
    'stroke-width': 2.5,
    stroke: background,
    style: 'paint-order:stroke',
  }
  board.points = readings.filter((own) => own.line !== undefined)
  dots.replaceChildren(
    ...board.points.map((own) =>
      make(sampleOf(series[own.series ?? -1], ring)),
    ),
  )
  mode.lift?.(board, readings)
}

/** Draws the sign, the points, and the panel at one place of their way. */
function paint(
  board: Mode.Board,
  goal: Mode.Goal,
  draw: Cursor.Cursor | false | undefined,
): void {
  const [x, y, left, top] = goal
  const { dots, isCallout, options, points, sign, stage, surface, veil } = board
  const { scene } = stage
  const {
    plot: [, edge, , down],
  } = scene
  const upper = isCallout ? top + surface.offsetHeight : edge
  // The line of a callout ends at its bar.
  const low = isCallout && veil.firstChild ? Math.max(y, upper) : edge + down
  surface.style.transform = `translate(${left}px,${top}px)`
  const base = Stops.baseOf(scene, options)
  const shape = draw && draw({ base, ends: [upper, low], scene, x, y })
  sign.replaceChildren(...(shape ? [make(shape)] : []))
  for (const [i, point] of points.entries()) {
    const place = placeOnLine(board, point, x, y)
    dots.children[i]?.setAttribute('transform', `translate(${place})`)
  }
}

/** Returns where the point of a value lies while the sign is at a place. */
function placeOnLine(
  board: Mode.Board,
  point: Scene.Reading,
  x: number,
  y: number,
): readonly [x: number, y: number] {
  const { mode, stage } = board
  const { isLevel } = stage.scene
  const { line } = point
  if (!line) return [point.x, point.y]
  if (!mode.isShared) return [x, y]
  // A point stays on its line between two values, so it never shows a false
  // one.
  const shape = shapeOf(stage, line)
  const path = shape?.querySelector('path') ?? shape
  const outline = path?.getAttribute('d') ?? ''
  const along = trail(outline, isLevel ? y : x, isLevel)
  return isLevel ? [along ?? point.x, y] : [x, along ?? point.y]
}

/**
 * Hides the texts below a callout, and returns them. The key number always
 * gives way.
 */
function clear(
  stage: Chart.Stage,
  left: number,
  right: number,
  top: number,
): readonly SVGElement[] {
  const { scene } = stage
  const { plot, shapes, summary, theme } = scene as Chart.Heading & Scene.Scene
  let isKey = false
  return shapes.flatMap(([name, { fill, 'text-anchor': anchor, x, y }], i) => {
    // The texts of the header start at the edge of the card.
    const isHead =
      name === 'text' &&
      !anchor &&
      Number(y) < plot[1] &&
      x === sizeOf(scene, 'space').padding
    const text = shapeOf(stage, i + 1)
    if (!isHead || !text) return []
    const box = text.getBBox()
    isKey ||= !!summary && fill === theme.label
    const isFree =
      box.x >= right + 8 ||
      box.x + box.width <= left - 8 ||
      box.y + box.height <= top
    if (isFree && !isKey) return []
    text.style.transition = `opacity ${sizeOf(scene, 'motion').fade}s`
    text.style.opacity = '0'
    return [text]
  })
}

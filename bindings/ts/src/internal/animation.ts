/**
 * Moves a chart from one drawing to the next one. The new picture is on the page from the start.
 * Each frame writes numbers between the old picture and the new one. At the end, the picture has
 * the text that the core wrote. A page loads this module with the first chart that moves.
 * @module
 */
import type { Chart } from '../chart.js'
import type { Motion } from '../motion.js'
import type * as Custom from './custom.js'
import type { Data } from './data.js'
import { clamp, set } from './dom.js'
import * as Form from './form.js'
import * as Moment from './moment.js'
import type * as Page from './page.js'
import * as Player from './player.js'
import * as Shape from './shape.js'
import * as Tween from './tween.js'
import * as Ways from './ways.js'
import type * as Wheel from './wheel.js'

/** The most values that a chart can have to move. A larger chart jumps. */
const valuesMax = 1_000
/** The most shapes. A chart with a label for each value has about two for each value. */
const shapesMax = 2_500

/** The motion of a chart, ready to start. */
export type Mover = {
  /** Reads the picture on the page, before another one replaces it. */
  readonly capture: () => void
  /** Moves from the last picture to the one on the page. */
  readonly start: (slots: readonly Custom.Slot[]) => void
}

/** What the motions of one page have in common. */
type Known = {
  before?: Shape.Picture | undefined
  /** The shapes that a function draws in this frame. */
  customs: (readonly [Shape.Shape, fields: readonly number[]])[]
  /** Whether the next drawing moves. Without an old picture, it is the first one. */
  isReady: boolean
  /** The names of the shapes on the page, with their picture. */
  named?: { readonly list: string; readonly svg: Element } | undefined
  /** Reads the shapes that functions move. */
  keep?: (() => readonly Shape.Shape[]) | undefined
  /** Whether the application knows about a motion that another drawing ended. */
  isOpen?: boolean
  /** The time of its last frame. */
  last?: number | undefined
  run?: Player.Run | undefined
  shapes: readonly Shape.Shape[]
  /** The way of the height of the picture. */
  size?: Shape.Track | undefined
  slices?: Wheel.Slices | undefined
  wheel?: typeof Wheel | undefined
  /** The way of the window over lines that enter. */
  width?: Shape.Track | undefined
}

const pages = new WeakMap<Page.Page, Known>()

/** Loads what the chart of a page needs to move. */
export async function load(page: Page.Page): Promise<Mover> {
  const known = pages.get(page) ?? { customs: [], isReady: false, shapes: [] }
  pages.set(page, known)
  const { coordinates, marks } = Shape.parse(page.chart!)
  if (coordinates || marks.some(({ type }) => /^(arc|tree)$/.test(type)))
    known.wheel ??= await import('./wheel.js')
  known.slices ??= known.wheel?.collect(page)
  return {
    capture: () => capture(page, known),
    start: (slots) => start(page, known, slots),
  }
}

/** Returns the options of the application. */
function optionsOf({ options }: Page.Page): Motion {
  const { motion } = options
  const own = typeof motion === 'function' ? motion() : motion
  return typeof own === 'object' ? own : {}
}

const pictureOf = (page: Page.Page) => page.client!.state.svg as unknown as Element

const isLarge = ({ stops }: Data, svg: Element) =>
  stops.reduce((sum, stop) => sum + stop[4].length, 0) > valuesMax ||
  svg.childElementCount > shapesMax

/** Asks the core for the marks of a chart. */
function listMarks(page: Page.Page, chart: Chart, width: number): string {
  const { json } = page.tools!.split(chart)
  const { appearance, module } = page.options
  const { view } = page
  return page.tools!.draw({ appearance, chart: json, module, output: 'marks', view, width })
}

/** Names the shapes of the picture on the page. */
function name(page: Page.Page, known: Known, chart: Chart, slots?: readonly Custom.Slot[]) {
  const data = page.client!.data()
  const svg = pictureOf(page)
  if (known.named?.svg !== svg)
    known.named = { list: listMarks(page, chart, data.size[0]), svg }
  return Shape.read({
    chart,
    data,
    draw: (shape, fields) => known.customs.push([shape, fields]),
    key: optionsOf(page).key,
    list: known.named.list,
    slots,
    svg,
    wheel: (element, fields) => known.slices?.add(element, fields),
  })
}

function capture(page: Page.Page, known: Known): void {
  const { client, drawn } = page
  known.before = undefined
  known.isReady = !client
  if (!client || !drawn) return
  const data = client.data()
  const { state } = client
  const svg = pictureOf(page)
  // A frame of a zoom has no values, and a gesture must not wait for a motion.
  if (page.zoom?.()?.isMoving || (!known.run && isLarge(data, svg))) {
    page.settle?.()
    return
  }
  // The shapes of the last motion are at rest, and they belong to this picture.
  const isKnown = known.shapes[0] && known.named?.svg === svg
  const chart = Shape.parse(drawn)
  // A drawing that stood still has no shapes with names yet.
  if (!isKnown) known.shapes = name(page, known, chart, page.slots).shapes
  const { run, shapes, width } = known
  const size = Form.read(svg).fields
  known.isReady = true
  known.before = {
    chart,
    colors: Ways.readColors(shapes),
    data,
    scale: state.root.clientWidth / data.size[0],
    shapes,
    shared: [...svg.querySelectorAll(':scope>style,:scope>defs,:scope>g>style,:scope>g>defs')],
    size: wayOf(run, known.size) ?? { aim: size, now: size },
    tooltip: findTooltip(page),
    width: wayOf(run, width),
  }
  if (!run) return
  known.before = { ...known.before, shapes: [...shapes, ...(known.keep?.() ?? [])] }
  for (const track of run.tracks) {
    const { form, now, shape, toShape = (numbers) => numbers } = track
    if (!shape) continue
    const aim = toShape(Player.aimOf(run, track))
    Object.assign(shape, { aim, form: form ?? shape.form, now: toShape(now) })
  }
  // The next motion goes on from here, so this one has no end.
  run.end()
  Object.assign(known, { isOpen: true, last: run.last, run: undefined })
}

/** Returns where a part of the picture is, and where its speed leads. */
const wayOf = (run: Player.Run | undefined, track: Shape.Track | undefined) =>
  run && track && { aim: Player.aimOf(run, track), now: track.now }

/** Returns the goal of the tooltip beside the marks at rest. */
function findTooltip({ client }: Page.Page): readonly number[] | undefined {
  const { state } = client!
  return state.at !== null && state.data.panel ? state.way?.find(state) : undefined
}

/** Returns the seconds of a motion, or 0 without one. */
function secondsOf(own: boolean | number | undefined, preset: number): number {
  if (own === false || Number.isNaN(own)) return 0
  return typeof own === 'number' ? clamp(own, 0, Player.secondsMax) : preset
}

/** Moves the size of the picture. The parts around the chart then follow without a jump. */
function resize(page: Page.Page, { aim, now }: Shape.Picture['size']): Shape.Track | undefined {
  const svg = pictureOf(page)
  const size = Form.read(svg)
  if (now.every((value, i) => value === size.fields[i] && value === aim[i])) return undefined
  const put = (numbers: readonly number[]) => {
    size.put(numbers)
    set(page.client!.state.cursor, { viewBox: svg.getAttribute('viewBox')! })
  }
  return { aim, from: now, now, put, to: size.fields }
}

function start(page: Page.Page, known: Known, slots: readonly Custom.Slot[]): void {
  begin(page, known, slots)
  // The new picture can be the one that the last motion showed at this moment.
  if (known.isOpen && !known.run) page.options.onMotion?.({ isEntry: false, isMoving: false })
  Object.assign(known, { isOpen: false, last: undefined })
}

/** Returns whether a function of the application moves a mark. */
const isMoved = (mark: Chart['marks'][number]) => 'motion' in mark && !!mark.motion

/** Starts a motion, or nothing for a chart that stands still. */
function begin(page: Page.Page, known: Known, slots: readonly Custom.Slot[]): void {
  const { before, isReady } = known
  const data = page.client!.data()
  const svg = pictureOf(page)
  Object.assign(known, { before: undefined, shapes: [], size: undefined, width: undefined })
  if (!isReady || isLarge(data, svg)) return
  const chart = Shape.parse(page.chart!)
  const { shapes, times } = name(page, known, chart, slots)
  const motion = optionsOf(page)
  const seconds = before ? secondsOf(motion.update, times[1]) : secondsOf(motion.enter, times[0])
  if (!seconds) return

  const layer = document.createElementNS('http://www.w3.org/2000/svg', 'g')
  const scale = page.client!.state.root.clientWidth / data.size[0]
  const past = before && Shape.fit(before, data, scale)
  const parts = Ways.find({ before: past, chart, data, layer, shapes, wheel: known.wheel })
  const size = before && resize(page, before.size)
  if (size) parts.tracks.push(size)
  const isEntry = !before
  const shown = Moment.replace({ ...parts, chart, data, isEntry, layer, shapes })
  const isCustom = [...shapes, ...parts.gone].some(({ element }) => element.tagName === 'g')
  if (!parts.tracks[0] && !isCustom && !layer.firstChild && !chart.marks.some(isMoved)) return
  svg.append(layer)
  const { tracks } = parts
  const run = { end: () => {}, seconds: 0, tracks, tween: Tween.create(seconds, motion.curve) }
  const all = [...shapes, ...parts.gone]
  Object.assign(known, { keep: shown.keep, run, shapes: all, size, width: parts.width })
  const customs = isCustom ? shapes.filter(({ slot }) => slot) : []
  move({ chart, customs, isEntry, known, layer, motion, page, parts, run, shapes, shown })
  lead(page, before, seconds)
}

type Moving = {
  readonly chart: Chart
  /** The shapes that functions of the application draw. */
  readonly customs: readonly Shape.Shape[]
  readonly isEntry: boolean
  readonly known: Known
  readonly layer: Element
  readonly motion: Motion
  readonly page: Page.Page
  readonly parts: Ways.find.Result
  readonly run: Player.Run
  readonly shapes: readonly Shape.Shape[]
  readonly shown: Moment.replace.Result
}

/** Draws each frame of a motion, and the picture at its end. */
function move(options: Moving): void {
  const { chart, isEntry, known, layer, motion, page, parts, run, shapes, shown } = options
  const { state } = page.client!
  const customs = options.customs.map((own) => [own, own.form.fields] as const)
  const svg = pictureOf(page)
  // The style of the chart fades its texts for the tooltip. That fade would lag behind the frames.
  const free = Form.dress(svg, '--sg-fade:0s')
  Player.watch(state)
  const paint = (progress: Tween.Progress) => {
    // A shape without a way still reads the progress.
    known.customs = [...customs]
    for (const track of parts.tracks) track.put((track.now = Player.at(progress, track)))
    shown.paint(progress.share)
    for (const mix of parts.mixes) mix(progress.share)
    known.slices?.draw()
    const own = { isEntry, progress: progress.share }
    Moment.draw({ chart, motion: own, page, shapes: known.customs })
    Player.follow(state)
  }
  const rest = () => {
    if (known.run === run) known.run = undefined
    known.width = undefined
    for (const shape of shapes) {
      const { element, fields, restore } = shape.form
      restore()
      for (const name of ['clip-path', 'opacity']) element.removeAttribute(name)
      shape.now = shape.aim = [...fields, 1]
    }
    for (const mix of parts.mixes) mix(1)
    for (const track of parts.tracks) if (!track.shape) track.put(track.to)
    layer.remove()
    free()
    known.shapes = shapes
    Moment.draw({ chart, page, shapes: customs })
    Player.follow(state)
    // Another mark can be under a pointer that did not move.
    if (state.pointer && state.at !== null) page.client!.refresh()
  }
  Player.play({ isEntry, last: known.last, motion, page, paint, rest, run })
}

/** Moves the tooltip with the marks. Its words have changed already. */
function lead(page: Page.Page, before: Shape.Picture | undefined, seconds: number): void {
  const { state } = page.client!
  const goal = page.settle && findTooltip(page)
  if (!goal) return
  const isSame = before?.tooltip?.length === goal.length
  if (isSame) state.spring.aim(before.tooltip, 0)
  state.spring.aim(goal, isSame ? seconds : 0)
}

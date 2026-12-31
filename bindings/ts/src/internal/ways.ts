/**
 * Finds the way of each shape: from its old place to its new one, or from where it enters, or to
 * where it leaves.
 * @module
 */
import type { Chart } from '../chart.js'
import * as Curve from './curve.js'
import type { Data } from './data.js'
import { set } from './dom.js'
import * as Form from './form.js'
import * as Match from './match.js'
import * as Outline from './outline.js'
import * as Outside from './outside.js'
import type { Picture, Shape, Track } from './shape.js'
import * as Trace from './trace.js'
import type * as Wheel from './wheel.js'

/** The space around the plot where a shape that enters or leaves is visible, in pixels. */
const margin = 6

export declare namespace find {
  type Options = {
    /** The old picture. Without it, the chart appears for the first time. */
    readonly before: Picture | undefined
    readonly chart: Chart
    readonly data: Data
    /** Holds the shapes that leave, and the areas that cut others. */
    readonly layer: Element
    readonly shapes: readonly Shape[]
    readonly wheel: typeof Wheel | undefined
  }
  type Result = {
    /** The old shapes that have no new one. */
    readonly gone: readonly Shape[]
    /** Change the colors that differ, by the share of the way. */
    readonly mixes: readonly ((share: number) => void)[]
    /** The old shape of each new one. */
    readonly pairs: ReadonlyMap<Shape, Shape>
    readonly tracks: Track[]
    /** The way of the window over lines that enter. */
    readonly width?: Track | undefined
  }
}

type Options = find.Options & {
  /** The addresses of the areas that cut the shapes, by the axis. */
  readonly cuts: Map<string, string>
  /** The loops of a radar that get or lose a corner. */
  readonly loops: Outline.Morph[]
  readonly mixes: ((share: number) => void)[]
  readonly pairs: ReadonlyMap<Shape, Shape>
  readonly tracks: Track[]
}

type Way = Pick<Track, 'aim' | 'from' | 'to' | 'toShape'>

/** What writes the numbers of a way. */
type Pen = Pick<Form.Form, 'element' | 'put'>

/** Returns the ways of all shapes. A shape that stays has none. */
export function find(own: find.Options): find.Result {
  const { before, chart, data, layer, shapes, wheel } = own
  const pairs = Match.find(own)
  const tracks: Track[] = []
  const mixes: ((share: number) => void)[] = []
  const options: Options = { ...own, cuts: new Map(), loops: [], mixes, pairs, tracks }
  const outside = Outside.create(options)
  const ride = ({ form, now }: Shape, isLeaving: boolean) =>
    form.kind === 'dot' ? wheel?.ride(options.loops, now, isLeaving) : undefined
  const used = new Set(pairs.values())
  const lines = findLines(shapes)
  const slices = new Map(
    [...pairs].filter(([{ form }]) => form.kind === 'slice').map((pair) => [pair[0].owner, pair]),
  )

  // The lines of a chart that appears show their true shape, and a growing window shows them.
  const isLine = ({ item, mark }: Shape) =>
    item?.type === 'path' || (item?.type === 'dot' && chart.marks[mark!]?.type !== 'dot')
  const isSwept = (shape: Shape) =>
    data.round ? chart.marks[shape.mark ?? -1]?.type === 'flow' && !!shape.item : isLine(shape)
  const window = !before || before.width ? open(options) : undefined

  for (const shape of shapes) {
    const old = pairs.get(shape)
    const isCovered = window && isSwept(shape) && shape.form.element.tagName !== 'g'
    if (isCovered) set(shape.form.element, { 'clip-path': window.id })
    if (old && keep(options, old, shape, { isCovered, lines, slices })) continue
    if (old) used.delete(old)
    const isFrame = shape.on || (!shape.item && shape.mark === undefined)
    if (isStill(shape) || (!before && (isFrame || isSwept(shape)))) continue
    const corner = ride(shape, false)
    const from = corner?.place ?? outside(shape, false)
    const aim = corner?.aim ?? outside(shape, false, 'aim')
    if (before) limit(options, shape)
    add(options, shape, { aim, from, to: [...shape.form.fields, 1] })
  }

  const gone = (before?.shapes ?? []).filter((shape) => !used.has(shape))
  // The rules for dark pages are in the old picture, and so are its gradients.
  if (gone[0]) layer.append(...before!.shared)
  for (const shape of gone) {
    if (isStill(shape)) continue
    layer.append(shape.element)
    shape.form.element.removeAttribute('clip-path')
    limit(options, shape)
    const to = shape.isCopy
      ? [...shape.now.slice(0, -1), 0]
      : (ride(shape, true)?.place ?? outside(shape, true))
    add(options, shape, { aim: shape.aim, from: shape.now, to })
  }
  if (window) tracks.push(window.track)
  return { gone, mixes, pairs, tracks, width: window?.track }
}

/**
 * Returns whether a shape is the background, or a word beside the plot, such as a title or a key
 * number. The old word can be wrong now, so the new one takes its place at once.
 */
const isStill = ({ form, mark, on }: Shape) =>
  (form.kind === 'text' || (form.kind === 'box' && form.fields[0]! < 1)) &&
  !on && mark === undefined

/** Returns the line of each series by the key of its last dot. */
function findLines(shapes: readonly Shape[]): ReadonlyMap<string, Shape> {
  const isStroke = ({ item }: Shape) => item?.type === 'path' && item.paint === 'stroke'
  const toKey = ({ key }: Shape) => key.replace(/^path/, 'dot').replace(/\|[^|]*\|stroke#0$/, '|#0')
  return new Map(shapes.filter(isStroke).map((shape) => [toKey(shape), shape]))
}

type Helpers = {
  readonly isCovered: boolean | undefined
  readonly lines: ReadonlyMap<string, Shape>
  /** The slices that stay, by the mark, the series, and the row. */
  readonly slices: ReadonlyMap<string | undefined, readonly [next: Shape, old: Shape]>
}

/** Moves a shape that both pictures have. It returns false for two shapes that do not fit. */
function keep(options: Options, old: Shape, shape: Shape, helpers: Helpers): boolean {
  const { data } = options
  const { form, item } = shape
  mix(options, old, shape)
  // A shape can still be on its way from outside of the plot.
  if (!helpers.isCovered && old.form.element.hasAttribute('clip-path')) limit(options, shape)
  const isSame =
    old.form.kind === form.kind &&
    old.form.fields.length === form.fields.length &&
    (form.kind !== 'outline' || old.form.words.join() === form.words.join())
  const way = { aim: old.aim, from: old.now, to: [...form.fields, 1] }
  if (isSame && !isShifted(options, old, shape)) {
    const line = item?.type === 'dot' && !data.round ? helpers.lines.get(shape.key) : undefined
    const slice = form.kind === 'text' ? helpers.slices.get(shape.owner) : undefined
    const turn = slice && turnAround(data, slice, old, shape)
    // The end of a line can come from outside of the plot, and its dot goes with it.
    if (line?.form.element.hasAttribute('clip-path') && !helpers.isCovered) limit(options, shape)
    if (turn) add(options, shape, turn, turn)
    else add(options, shape, way, line && ride(shape, line, data))
    return true
  }
  const morph = join(options, old, shape)
  if (!morph) return false
  if (data.round) options.loops.push(morph)
  const { element } = form
  const { aim, from, names, to, words } = morph
  const own = { ...form, fields: to, names, put: toPut(element, words), words }
  if (!helpers.isCovered) limit(options, shape)
  const fade = (numbers: readonly number[], shade: readonly number[]) => [
    ...numbers,
    shade.at(-1)!,
  ]
  add(options, shape, { aim: fade(aim, old.aim), from: fade(from, old.now), to: [...to, 1] }, own)
  return true
}

/** Adds a way, when the shape does not stand still. */
function add(options: Options, shape: Shape, way: Way, pen: Pen = shape.form): void {
  const { aim, from, to } = way
  const isNear = (value: number, i: number) => Math.abs(value - to[i]!) < 0.005
  if (from.every(isNear) && aim.every(isNear)) return
  const last = to.length - 1
  const hasFade = [from, aim, to].some((numbers) => numbers[last] !== 1)
  const put = (numbers: readonly number[]) => {
    pen.put(numbers.slice(0, -1))
    if (hasFade) set(pen.element, { opacity: Form.round(Math.max(0, numbers[last]!)) })
  }
  // The next motion starts from the outline of this one, and not from the one of the core.
  const form = 'words' in pen ? (pen as Form.Form) : shape.form
  options.tracks.push({ ...way, form, now: from, put, shape })
}

/** Adds an area that cuts the shapes which point to it. */
function addClip(layer: Element, box: readonly number[]) {
  const id = `sg-${Math.random().toString(36).slice(2)}`
  const ns = 'http://www.w3.org/2000/svg'
  const clip = document.createElementNS(ns, 'clipPath')
  const rect = document.createElementNS(ns, 'rect')
  const [x, y, width, height] = box
  set(clip, { id })
  set(rect, { height: height!, width: width!, x: x!, y: y! })
  clip.append(rect)
  layer.prepend(clip)
  return { id: `url(#${id})`, rect }
}

/** Hides what a shape shows past the ends of its base axis. A dot reaches past its value. */
function limit(options: Options, { form, mark, on }: Shape): void {
  const { chart, cuts, data, layer } = options
  if (data.round || form.kind === 'text' || on) return
  const name = Match.axesOf(chart, mark)[data.level ? 0 : 1]
  // The part of a dot that shows touches the end of its line.
  const reach = form.kind === 'dot' ? form.fields[2]! + 2 : 1
  const key = `${name} ${reach}`
  if (!cuts.has(key)) {
    const box = grow(data)
    const [start, end] = [...(Trace.find(data, name)?.range ?? [])].sort((a, b) => a - b)
    if (start !== undefined) {
      box[data.level ? 0 : 1] = start - reach
      box[data.level ? 2 : 3] = end! - start + 2 * reach
    }
    cuts.set(key, addClip(layer, box).id)
  }
  set(form.element, { 'clip-path': cuts.get(key)! })
}

/** Returns the plot with the space around it. */
function grow({ plot: [x, y, width, height] }: Data): number[] {
  return [x - margin, y - margin, width + 2 * margin, height + 2 * margin]
}

/** Opens a window over the lines from the start of their axis to its end. */
function open({ before, data, layer }: Options): { readonly id: string; readonly track: Track } {
  const box = data.round ? [0, 0, ...data.size] : grow(data)
  const [length, size] = data.level || data.round ? [box[2]!, 'width'] : [box[3]!, 'height']
  const { id, rect } = addClip(layer, box)
  const { aim, now } = before?.width ?? { aim: [0], now: [0] }
  const put = ([value]: readonly number[]) =>
    set(rect, { [size]: Math.max(0, Form.round(value!)) })
  return { id, track: { aim, from: now, now, put, to: [length] } }
}

/** Keeps the dot at the end of a line on the line. */
function ride({ form }: Shape, line: Shape, data: Data): Pen {
  const isLevel = !!data.level
  return {
    element: form.element,
    put([x, y, size]) {
      const own = Curve.find(new Map(), line.form.element, isLevel ? x! : y!, isLevel)
      form.put(isLevel ? [x!, own ?? y!, size!] : [own ?? x!, y!, size!])
    },
  }
}

/** Moves a label around the center of a circle, beside its slice. */
function turnAround(
  data: Data, [next, last]: readonly [Shape, Shape], old: Shape, { form }: Shape,
): Pen & Way {
  const [cx, cy] = data.round!.center
  const turn = ([x = 0, y = 0, ...rest]: readonly number[], { now }: Shape) => {
    const angle = (Math.atan2(cy - y, x - cx) * 180) / Math.PI
    const middle = (now[0]! + now[1]!) / 2
    const own = angle + Math.round((middle - angle) / 360) * 360
    return [own, Math.hypot(x - cx, y - cy), ...rest]
  }
  const toShape = ([angle = 0, far = 0, ...rest]: readonly number[]) => {
    const radians = (angle * Math.PI) / 180
    const [x, y] = [Math.cos(radians) * far + cx, cy - Math.sin(radians) * far]
    // A turned label has its place in the turn once more.
    return rest.length > 1 ? [x, y, rest[0]!, x, y, ...rest.slice(3)] : [x, y, ...rest]
  }
  return {
    aim: turn(old.aim, last),
    element: form.element,
    from: turn(old.now, last),
    put: (numbers) => form.put(toShape(numbers)),
    to: turn([...form.fields, 1], next),
    toShape,
  }
}

const toPaint = ({ form: { element } }: Shape) =>
  ['class', 'fill', 'stroke', 'style'].map((name) => element.getAttribute(name)).join()

/** Returns the property with the color of a shape. */
const inkOf = ({ form: { element } }: Shape) =>
  element.getAttribute('fill') === 'none' ? 'stroke' : 'fill'

/** Reads the colors of a picture. Shapes with the same paint have the same color. */
export function readColors(shapes: readonly Shape[]): ReadonlyMap<string, string> {
  const colors = new Map<string, string>()
  for (const shape of shapes) {
    const paint = toPaint(shape)
    if (!shape.item || colors.has(paint)) continue
    colors.set(paint, getComputedStyle(shape.form.element)[inkOf(shape)])
  }
  return colors
}

/** Changes the color of a mark on its way. The order of the names can give it another one. */
function mix({ before, mixes }: Options, old: Shape, shape: Shape): void {
  const paint = toPaint(old)
  const from = before!.colors.get(paint)
  if (!shape.item || !from || paint === toPaint(shape)) return
  const ink = inkOf(shape)
  const { element } = shape.form
  const to = getComputedStyle(element)[ink]
  if (from === to || !/^rgb/.test(from) || !/^rgb/.test(to)) return
  let free = () => {}
  mixes.push((share) => {
    free()
    const part = Form.round(Math.max(0, share) * 100)
    if (share < 1) free = Form.dress(element, `${ink}:color-mix(in srgb,${to} ${part}%,${from})`)
  })
}

/** Returns the names around a circle. */
const listNames = (data: Data) => data.stops.map((stop) => stop[2])

/** Returns the base axis of a line in one drawing. */
const baseOf = (chart: Chart, { mark }: Shape, data: Data) =>
  Trace.find(data, Match.axesOf(chart, mark)[data.level ? 0 : 1])

/** Joins an old line and a new one, or an old loop and a new one. */
function join(options: Options, old: Shape, shape: Shape): Outline.Morph | undefined {
  const { before, chart, data, wheel } = options
  if (shape.item?.type !== 'path') return undefined
  const last = before!.data
  const line = ({ aim, form, now }: Shape) => ({ aim, fields: now.slice(0, -1), words: form.words })
  if (data.round) {
    // A loop that did not reach its goal still has the corners of the picture before it.
    const names = old.form.names ?? listNames(last)
    return wheel?.pair(line(old), line(shape), names, listNames(data))
  }
  const isLevel = !!data.level
  const [from, to] = [baseOf(chart, shape, last), baseOf(chart, shape, data)]
  const stay = (px: number) => px
  // Names in another order would tangle the line. It then moves from place to place.
  const isInOrder = from && to && Trace.isInOrder(from, to)
  const turn = ({ x, y }: Match.Traces) => {
    const [base, value] = isLevel ? [x, y] : [y, x]
    return { base: isInOrder ? base : stay, value }
  }
  return Outline.pair({
    isLevel,
    next: line(shape),
    old: line(old),
    ranges: [from?.range ?? [0, 0], to?.range ?? [0, 0]],
    toNew: turn(Match.traceOf(chart, shape, [last, data])),
    toOld: turn(Match.traceOf(chart, shape, [data, last])),
  })
}

/** Writes an outline that has other pieces than the one of the core. */
function toPut(element: Element, words: readonly string[]): Form.Form['put'] {
  return (numbers) => {
    let text = words[0]!
    numbers.forEach((value, i) => (text += Form.round(value) + words[i + 1]!))
    set(element, { d: text })
  }
}

/** Returns whether two lines with the same number of points have them at other places. */
function isShifted({ before, chart, data }: Options, old: Shape, shape: Shape): boolean {
  if (shape.item?.type !== 'path') return false
  const last = before!.data
  if (data.round) return listNames(last).join() !== listNames(data).join()
  const trace = Trace.follow(baseOf(chart, shape, last), baseOf(chart, shape, data))
  return shape.form.fields.some((value, i) => {
    const isBase = i % 2 === (data.level ? 0 : 1)
    return isBase && Math.abs(trace(old.now[i]!) - value) > 0.5
  })
}

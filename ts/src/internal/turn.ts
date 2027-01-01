/**
 * @module Moves the slices, the loops, the trees, the funnels, and the flows of
 * a chart.
 */
import type * as Morph from '../Morph.js'
import type * as Scene from '../Scene.js'
import type { Slice } from './circle.js'
import type { Own } from './drawn.js'
import { count, isLike, put, read, wordsOf } from './identity.js'
import type { Form, Key, Kind } from './identity.js'
import * as Loops from './loops.js'
import * as Numbers from './numbers.js'
import type * as Progress from './progress.js'
import * as Rings from './rings.js'
import { isStill } from './ways.js'
import type { Way } from './ways.js'

/**
 * Reads the shapes of a round chart. The card and the words beside the plot
 * stand still.
 */
export function open(
  scene: Scene.Scene,
  picture?: Element,
  key?: Key,
): readonly Form[] {
  const { shapes } = scene
  const counts = new Map<unknown, number>()
  return shapes.flatMap((outer: Own, i): readonly Form[] => {
    const shape = outer.own?.base ?? outer
    const element = picture?.children[i + 1] as SVGElement | undefined
    // The card has the height of the picture.
    if (!i) return [read('round card', shape, element)]
    const entries = outer[4] ?? []
    const kind = kindOf(shape, entries)
    if (!kind) return []

    const [tag, { fill, stroke, 'stroke-width': width }, content] = shape
    const [entry] = entries
    const isLoop = kind === 'line'
    let own = `${content ?? stroke}`
    if (entry) own = nameOf(entry, key)
    if (isLoop) own = `${entry?.id?.[0]} ${fill === 'none'}`
    const word = `round ${kind} ${tag} ${own}`
    const name = `${word} ${count(counts, word)}`
    const isText = tag === 'text'
    const boxes = isText || entry?.slice ? [] : entries
    const form = {
      ...read(name, shape, element, kind, boxes),
      entries,
      shape: outer,
    }
    if (entry?.slice)
      return [isText ? toTurned(form, entry.slice) : toSlice(form, entry.slice)]
    const isLink = entry && !isLoop && fill === 'none'
    return [isLink ? toLink(form, Number(width)) : form]
  })
}

/** Returns what a shape shows. The words beside the plot show nothing. */
function kindOf(
  shape: Scene.Shape,
  entries: readonly Scene.Entry[],
): Kind | undefined {
  const [tag, { style }] = shape
  const [entry, other] = entries
  if (!entry)
    return /line|path/.test(tag) || `${style}`.includes('tabular')
      ? 'tick'
      : undefined
  if (tag === 'text') return 'label'
  if (!other && entry.dot !== undefined) return 'point'
  return entry.id && !entry.slice ? 'line' : 'bar'
}

/** Returns the ways of all shapes, and the old shapes without a new one. */
export const find: Morph.Round['find'] = (forms, scene, olds, last) => {
  const { disc, kind } = scene
  const pairs = pair(forms, olds, disc?.isChain)
  const outside = placesOf(scene, forms, olds, pairs)
  const isFlow = !disc?.wheel && kind === 'Flow chart'
  const ways: Way[] = []
  /** The way of each corner of a loop, by the names of its line and its row. */
  const corners = new Map<string, Omit<Progress.Way, 'now'>>()
  const cornerOf = ({ entries: [entry], kind }: Form) =>
    kind === 'point' ? corners.get(`${entry?.id}`) : undefined
  /** Adds a way, and returns whether the shape moves. */
  const add = (way: Omit<Way, 'now'>): boolean => {
    if (isStill(way)) return false
    ways.push({ ...way, now: way.from })
    return true
  }
  for (const form of forms) {
    const { kind, to } = form
    const old = pairs.get(form)
    const isChanged = old && kind === 'line' && hasOtherRows(form, old)
    const joined = isChanged && joinLoops(form, old)
    if (joined) {
      const { names, text, ...way } = joined
      // A loop that stands still keeps its own numbers.
      if (add(way)) Object.assign(form, { names, text })
      const [line] = form.entries[0]?.id ?? []
      for (const [i, name] of names.entries()) {
        const at = (numbers: readonly number[]) =>
          numbers.slice(i * 2, i * 2 + 2)
        corners.set(`${[line, name]}`, {
          aim: at(way.aim),
          from: at(way.from),
          to: at(way.to),
        })
      }
      continue
    }
    if (old && !isChanged) {
      add({ aim: old.aim, form, from: old.now, to })
      continue
    }
    pairs.delete(form)
    if (kind === 'other' || (!last && (isFlow || kind === 'tick'))) continue
    const corner = cornerOf(form)
    const [aim, from] = corner
      ? [gather(form, corner.aim), gather(form, corner.from)]
      : [outside(form, false, 'aim'), outside(form, false)]
    add({ aim, form, from, to })
  }
  const kept = new Set(pairs.values())
  const gone = olds.filter((form) => form.kind !== 'other' && !kept.has(form))
  for (const form of gone) {
    const corner = cornerOf(form)
    const to = corner ? gather(form, corner.to) : outside(form, true)
    add({ aim: form.aim, form, from: form.now, to })
  }
  return { gone, pairs, ways }
}

/**
 * Returns the old shape of each new one. A slice that changes its order around
 * a whole circle has none, because it opens again.
 */
function pair(
  forms: readonly Form[],
  olds: readonly Form[],
  isChain: boolean | undefined,
): Map<Form, Form> {
  const free = new Map(olds.map((form) => [form.name, form]))
  const pairs = new Map<Form, Form>()
  for (const form of forms) {
    const old = free.get(form.name)
    if (old && (form.kind === 'line' || isLike(form, old))) pairs.set(form, old)
  }
  if (!isChain) return pairs
  const partOf = ({ entries: [entry] }: Form) =>
    `${entry?.mark} ${entry?.field}`
  const turned = Rings.part(forms.filter(isSlice), olds.filter(isSlice), pairs)
  const parts = new Set(turned.map(partOf))
  // The label of a slice that opens again fades with it.
  for (const [form] of pairs)
    if (form.kind === 'label' && parts.has(partOf(form))) pairs.delete(form)
  return pairs
}

function isSlice(form: Form): boolean {
  const {
    entries: [entry],
    kind,
  } = form
  return kind === 'bar' && !!entry?.slice
}

/**
 * Gives a slice its angles and its radii as numbers. A needle draws itself, so
 * its shape turns around the center.
 */
function toSlice(form: Form, slice: Slice): Form {
  const { center, end, inner, outer, start } = slice
  const to = [start, end, inner, outer, ...center, 1]
  return {
    ...form,
    aim: to,
    now: to,
    text: '',
    to,
    write(element, [start = 0, end = 0, inner = 0, outer = 0, x = 0, y = 0]) {
      const own = { center: [x, y] as const, end, inner, outer, start }
      if (slice.write) element.setAttribute('d', slice.write(own))
      else
        element.setAttribute(
          'transform',
          `rotate(${[slice.end - end, x, y].map(Numbers.px).join(' ')})`,
        )
    },
  }
}

/** Gives a label its angle beside a slice, and its distance from the center. */
function toTurned(form: Form, slice: Slice): Form {
  const {
    center: [cx, cy],
    end,
    start,
  } = slice
  const [x = 0, y = 0, turn = 0] = form.to
  const angle = (Math.atan2(cy - y, x - cx) * 180) / Math.PI
  const middle = (start + end) / 2
  const near = angle + Math.round((middle - angle) / 360) * 360
  const isTurned = form.keys.includes('transform')
  const to = [near, Math.hypot(x - cx, y - cy), ...(isTurned ? [turn] : []), 1]
  return {
    ...form,
    aim: to,
    now: to,
    text: isTurned ? 'turned' : '',
    to,
    write(element, [angle = 0, far = 0, turn = 0]) {
      const radians = (angle * Math.PI) / 180
      const x = Numbers.px(cx + Math.cos(radians) * far)
      const y = Numbers.px(cy - Math.sin(radians) * far)
      element.setAttribute('x', x)
      element.setAttribute('y', y)
      if (isTurned)
        element.setAttribute(
          'transform',
          `rotate(${Numbers.px(turn)} ${x} ${y})`,
        )
    },
  }
}

/**
 * Gives the link of a flow its width as a number, because the width is its
 * amount.
 */
function toLink(form: Form, width: number): Form {
  const to = [...form.to.slice(0, wordsOf(form).length - 1), width, 1]
  return {
    ...form,
    aim: to,
    now: to,
    to,
    write(element, now) {
      const [width = 0] = now.slice(-2)
      put({ ...form, element: element as SVGElement, entries: [] }, now)
      element.setAttribute('stroke-width', Numbers.px(width))
    },
  }
}

/**
 * Returns the name of a value. The mark, the name of its part, or the field
 * `key` tells it. A needle has no row.
 */
function nameOf(entry: Scene.Entry, key: Key | undefined): string {
  const { field, id, index = 0, mark, row = {} } = entry
  if (id) return id.join(' ')
  let own: unknown
  if (typeof key === 'function') own = key(row, index)
  else if (key !== undefined) own = row[key]
  return `${mark} ${own ?? field}`
}

/** Returns the names of the rows of a loop. */
function rowsOf(form: Form): readonly string[] {
  const { entries } = form
  return entries.map(({ id: [, row] = ['', ''] }) => row)
}

/** Returns whether the corners of two loops are not the same rows. */
function hasOtherRows(form: Form, old: Form): boolean {
  return (
    !isLike(form, old) || !!old.names || `${rowsOf(form)}` !== `${rowsOf(old)}`
  )
}

/**
 * Returns the numbers of a loop as corners with names, one list for each part
 * of its path.
 */
function cornersOf(
  form: Form,
  numbers: readonly number[],
): readonly Loops.Corners[] {
  // Two loops of one area show the same rows, and a loop on its way has more
  // corners than rows.
  const { names = rowsOf(form) } = form
  const size = names.length * 2
  const length = (wordsOf(form).length - 1) / size
  return Array.from({ length }, (_, loop) =>
    names.map((name, i) => {
      const at = loop * size + i * 2
      return [name, numbers.slice(at, at + 2)] as const
    }),
  )
}

/** Joins two loops with other corners. A loop with a gap has no result. */
function joinLoops(form: Form, old: Form) {
  const [aims, starts, ends] = [
    cornersOf(old, old.aim),
    cornersOf(old, old.now),
    cornersOf(form, form.to),
  ]
  const { length } = starts
  const isWhole = ({ text }: Form) => text.split('Z').length - 1 === length
  if (ends.length !== length || !isWhole(form) || !isWhole(old))
    return undefined
  const [olds = [], news = []] = [starts, ends].map(([own = []]) =>
    own.map(([name]) => name),
  )
  const names = Loops.join(olds, news)
  const lay = (loops: readonly Loops.Corners[]) => {
    const places = loops.map((loop) => Loops.spread(names, loop))
    // The first loop of an area is its edge, and the points of the tooltip lie
    // on it.
    const [edge = []] = places
    const boxes = rowsOf(form).flatMap((name) => [
      ...(edge[names.indexOf(name)] ?? []),
      0,
      0,
    ])
    return [...places.flat(2), ...boxes, 1]
  }
  const loop = names.map((_, i) => `${i ? 'L' : 'M'}0 0`).join('')
  return {
    aim: lay(aims),
    form,
    from: lay(starts),
    names,
    text: `${loop}Z`.repeat(length),
    to: lay(ends),
  }
}

/**
 * Returns where the shapes of a chart are before they enter, and after they
 * leave.
 */
function placesOf(
  scene: Scene.Scene,
  forms: readonly Form[],
  olds: readonly Form[],
  pairs: ReadonlyMap<Form, Form>,
) {
  const {
    disc: { center = [0, 0], isChain, wheel } = {},
    round,
    sources: [source],
  } = scene
  const [news, lasts] = [forms.filter(isSlice), olds.filter(isSlice)]
  const ring = Rings.open(news, lasts, pairs)
  const closeSlice = (form: Form, isLeaving: boolean, key: 'aim' | 'now') => {
    const [from = 0, to = 0, inner = 0, outer = 0, x = 0, y = 0, shade = 1] =
      form.now
    const all = isLeaving ? lasts : news
    // The bars of a rose grow from its middle, and the ones of rings along
    // their angle.
    if (wheel && round?.aim !== 'radius' && wheel.angle === source?.[0]) {
      const least = Math.min(...all.map(({ to: [, , inner = 0] }) => inner))
      return [from, to, least, least, x, y, shade]
    }
    const turn = (angle: number, shade: number) => [
      angle,
      angle,
      inner,
      outer,
      x,
      y,
      shade,
    ]
    if (wheel || !olds[0]) {
      const markOf = ({ entries: [entry] }: Form) => entry?.mark
      const first = all.find((own) => markOf(own) === markOf(form)) ?? form
      const [angle = 0] = first.now
      return turn(angle, shade)
    }
    if (!isChain) return turn((from + to) / 2, 0)
    return turn(isLeaving ? ring.leave(form) : ring.enter(form, key), shade)
  }
  return (
    form: Form,
    isLeaving: boolean,
    key: 'aim' | 'now' = 'now',
  ): readonly number[] => {
    if (isSlice(form)) return closeSlice(form, isLeaving, key)
    const { kind, now, tag, write } = form
    if (kind === 'line') return gather(form, center, 1)
    if (kind === 'point') return gather(form, center)
    const numbers = now.slice(0, -1)
    if (kind !== 'bar' || tag !== 'path' || write) return [...numbers, 0]
    // A stage of a funnel closes in its middle.
    const count = wordsOf(form).length - 1
    const isAcross = (_: number, i: number) => i < count && i % 2 === 0
    const xs = numbers.filter(isAcross)
    const middle = (Math.min(...xs) + Math.max(...xs)) / 2
    return [
      ...numbers.map((value, i) => (isAcross(value, i) ? middle : value)),
      0,
    ]
  }
}

/**
 * Returns the numbers of a loop, or of its point, when all of it lies in one
 * place. Its boxes have no size.
 */
function gather(
  form: Form,
  place: readonly number[],
  shade = 0,
): readonly number[] {
  const { keys, now, tag } = form
  const [x = 0, y = 0] = place
  const count = wordsOf(form).length - 1
  const numbers = now.slice(0, -1).map((_, i) => {
    const side = i < count ? i % 2 : (i - count) % 4
    if (side > 1 || (tag === 'circle' && keys[i] === 'r')) return 0
    return side ? y : x
  })
  return [...numbers, shade]
}

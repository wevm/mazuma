/**
 * Moves the marks without straight axes. A slice moves by its angles, and a ring stays closed. A
 * loop keeps its corners, and the other shapes move from place to place.
 * @module
 */
import {
  type Form,
  isLike,
  type Key,
  read,
  wordsOf,
} from './internal/identity.js'
import * as Loops from './internal/loops.js'
import * as Numbers from './internal/numbers.js'
import * as Rings from './internal/rings.js'
import type { Own } from './internal/drawn.js'
import type { Entry, Scene, Shape, Slice } from './internal/types.js'
import type { Turn, Way } from './internal/ways.js'

function sliceOf(form: Form) {
  const {
    entries: [entry],
    kind,
  } = form
  return kind === 'bar' ? entry?.slice : undefined
}

/** Writes numbers between the words of an attribute. */
function fill(words: readonly string[], numbers: readonly number[]) {
  return words.reduce(
    (text, word, i) => text + Numbers.px(numbers[i - 1]!) + word,
  )
}

/** Gives a slice its angles and its radii as numbers. */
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
      element.setAttribute('d', slice.write!(own))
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
  const [x = 0, y = 0, turn] = form.to
  const angle = (Math.atan2(cy - y, x - cx) * 180) / Math.PI
  const middle = (start + end) / 2
  const near = angle + Math.round((middle - angle) / 360) * 360
  const isTurned = form.keys.includes('transform')
  const to = [near, Math.hypot(x - cx, y - cy), ...(isTurned ? [turn!] : []), 1]
  return {
    ...form,
    aim: to,
    now: to,
    text: isTurned ? 'turned' : '',
    to,
    write(element, [angle = 0, far = 0, turn = 0]) {
      const radians = (angle * Math.PI) / 180
      const at = [
        cx + Math.cos(radians) * far,
        cy - Math.sin(radians) * far,
      ].map(Numbers.px)
      element.setAttribute('x', at[0]!)
      element.setAttribute('y', at[1]!)
      if (isTurned)
        element.setAttribute(
          'transform',
          `rotate(${[Numbers.px(turn), ...at].join(' ')})`,
        )
    },
  }
}

/** Gives the link of a flow its width as a number, because the width is its amount. */
function toLink(form: Form, width: number): Form {
  const words = wordsOf(form)
  const to = [...form.to.slice(0, words.length - 1), width, 1]
  return {
    ...form,
    aim: to,
    now: to,
    to,
    write(element, now) {
      element.setAttribute('d', fill(words, now))
      element.setAttribute('stroke-width', Numbers.px(now.at(-2)!))
    },
  }
}

/** Returns the name of a value. The mark, the name of its part, or the field `key` tells it. */
function nameOf(entry: Entry, key: Key | undefined): string {
  const { field, id, index, mark, row } = entry
  if (id) return id.join(' ')
  const own =
    typeof key === 'function'
      ? key(row, index!)
      : key === undefined
        ? key
        : row[key]
  return `${mark} ${own ?? field}`
}

/** Reads the shapes of a round chart. The card and the words beside the plot stand still. */
function open(scene: Scene, picture?: Element, key?: Key): readonly Form[] {
  const { disc, shapes, sources } = scene
  // The values of polar axes know their shapes, and the shape of another mark knows its value.
  for (const entry of disc!.wheel
    ? sources.flatMap(([, , entries]) => entries)
    : [])
    if (entry.shape) shapes[entry.shape - 1]![4] = [entry]
  const counts = new Map<string, number>()
  return shapes.flatMap((outer, i): readonly Form[] => {
    const shape = (outer as Own).own?.base ?? outer
    const [tag, { fill, stroke, style, 'stroke-width': width }, content] =
      shape as Shape
    const entries = outer[4] ?? []
    const [entry, other] = entries
    const isTick =
      tag === 'line' || tag === 'path' || `${style}`.includes('tabular')
    const element = picture?.children[i + 1] as SVGElement
    // The card has the height of the picture, and the words beside the plot stand still.
    if (!i) return [read('round card', shape as Shape, 'other', [], element)]
    if (!entry && !isTick) return []
    const isText = tag === 'text'
    const isPoint = !other && entry?.dot !== undefined
    const kind = !entry ? 'tick' : isText ? 'label' : isPoint ? 'point' : 'bar'
    const isLoop = !!entry?.id && !entry.slice && !isText && kind !== 'point'
    const own = entry
      ? `${isLoop ? `loop ${entry.id![0]} ${fill === 'none'}` : nameOf(entry, key)}`
      : `${content ?? stroke}`
    const word = `round ${kind} ${tag} ${own}`
    counts.set(word, (counts.get(word) ?? 0) + 1)
    const boxes = isText || entry?.slice ? [] : entries
    const form = {
      ...read(
        `${word} ${counts.get(word)}`,
        shape as Shape,
        isLoop ? 'line' : kind,
        boxes,
        element,
      ),
      entries,
      shape: outer,
    }
    if (entry?.slice)
      return [isText ? toTurned(form, entry.slice) : toSlice(form, entry.slice)]
    const isLink = entry && !isLoop && fill === 'none'
    return [isLink ? toLink(form, Number(width)) : form]
  })
}

/** Returns the numbers of a loop as corners with names, one list for each part of its path. */
function cornersOf(
  form: Form,
  numbers: readonly number[],
): readonly Loops.Corners[] {
  // Two loops of one area show the same rows, and a loop on its way has more corners than rows.
  const names = form.names ?? form.entries.map(({ id }) => id![1])
  const count = wordsOf(form).length - 1
  const points = Array.from({ length: count / 2 }, (_, i) =>
    numbers.slice(i * 2, i * 2 + 2),
  )
  return Array.from({ length: points.length / names.length }, (_, k) =>
    names.map((name, i) => [name, points[k * names.length + i]!] as const),
  )
}

type Joined = Omit<Way, 'now'> & {
  readonly names: readonly string[]
  readonly text: string
}

/** Joins two loops with other corners. A loop with a gap has no result. */
function joinLoops(form: Form, old: Form): Joined | undefined {
  const isWhole = (own: Form) =>
    own.text.split('Z').length - 1 === cornersOf(own, own.now).length
  if (!isWhole(form) || !isWhole(old)) return undefined
  const [starts, aims, ends] = [
    cornersOf(old, old.now),
    cornersOf(old, old.aim),
    cornersOf(form, form.to),
  ]
  if (starts.length !== ends.length) return undefined
  const [olds, news] = [starts, ends].map(([own]) => own!.map(([name]) => name))
  const names = Loops.join(olds!, news!)
  // The first loop of an area is its edge, and the points of the tooltip lie on it.
  const lay = (loops: readonly Loops.Corners[], shade: number) => {
    const places = loops.map((loop) => Loops.spread(names, loop))
    const boxes = form.entries.flatMap(({ id }) => [
      ...places[0]![names.indexOf(id![1])]!,
      0,
      0,
    ])
    return [...places.flat(2), ...boxes, shade]
  }
  const text = starts
    .map(() => `${names.map((_, i) => `${i ? 'L' : 'M'}0 0`).join('')}Z`)
    .join('')
  return {
    aim: lay(aims, 1),
    form,
    from: lay(starts, 1),
    names,
    text,
    to: lay(ends, 1),
  }
}

/** Returns where the shapes of a chart are before they enter, and after they leave. */
function placesOf(
  scene: Scene,
  forms: readonly Form[],
  olds: readonly Form[],
  pairs: ReadonlyMap<Form, Form>,
) {
  const { disc, round } = scene
  const slices = forms.filter(sliceOf)
  const ring = Rings.open(slices, olds.filter(sliceOf), pairs)
  const isPolar = !!disc!.wheel
  const closeSlice = (form: Form, isLeaving: boolean, key: 'aim' | 'now') => {
    const numbers = [...form.now]
    const all = isLeaving ? olds.filter(sliceOf) : slices
    // The bars of a rose grow from its middle, and the ones of rings along their angle.
    if (
      isPolar &&
      round!.aim !== 'radius' &&
      disc!.wheel!.angle === scene.sources[0]![0]
    ) {
      numbers[2] = numbers[3] = Math.min(...all.map(({ to }) => to[2]!))
      return numbers
    }
    const { mark } = form.entries[0]!
    const own = all.find(({ entries: [entry] }) => entry!.mark === mark)
    let angle = own!.now[0]!
    if (!isPolar && olds[0]) {
      angle = (numbers[0]! + numbers[1]!) / 2
      if (disc!.isChain)
        angle = isLeaving ? ring.leave(form) : ring.enter(form, key)
      else numbers[numbers.length - 1] = 0
    }
    numbers[0] = numbers[1] = angle
    return numbers
  }
  return (
    form: Form,
    isLeaving: boolean,
    key: 'aim' | 'now' = 'now',
  ): readonly number[] => {
    if (sliceOf(form)) return closeSlice(form, isLeaving, key)
    const { kind, now, tag } = form
    const [x, y] = disc!.center ?? [0, 0]
    const last = now.length - 1
    if (kind === 'line')
      return now.map((_, i) => (i === last ? 1 : placeIn(form, i, [x, y])))
    if (kind === 'point')
      return now.map((_, i) => (i === last ? 0 : placeIn(form, i, [x, y])))
    // A stage of a funnel closes in its middle.
    if (kind === 'bar' && tag === 'path' && !form.write) {
      const xs = now
        .slice(0, wordsOf(form).length - 1)
        .filter((_, i) => !(i % 2))
      const middle = (Math.min(...xs) + Math.max(...xs)) / 2
      const isAcross = (i: number) => i < xs.length * 2 && !(i % 2)
      return now.map((value, i) =>
        i === last ? 0 : isAcross(i) ? middle : value,
      )
    }
    return [...now.slice(0, -1), 0]
  }
}

/** Returns a number of a loop or of its point in the middle of the circle. A box has no size. */
function placeIn(form: Form, i: number, center: readonly number[]): number {
  const { keys, tag, text } = form
  const count = text.split(/-?[\d.]+/).length - 1
  if (i < count) return tag === 'circle' && keys[i] === 'r' ? 0 : center[i % 2]!
  return (i - count) % 4 < 2 ? center[(i - count) % 4]! : 0
}

/** Returns the ways of all shapes, and the old shapes without a new one. */
const find: Turn['find'] = (forms, scene, olds, last) => {
  const free = new Map(olds.map((form) => [form.name, form]))
  const pairs = new Map<Form, Form>()
  for (const form of forms) {
    const old = free.get(form.name)
    if (old && (form.kind === 'line' || isLike(form, old))) pairs.set(form, old)
  }
  const turned = scene.disc!.isChain
    ? Rings.part(forms.filter(sliceOf), olds.filter(sliceOf), pairs)
    : []
  // The label of a slice that opens again fades with it.
  const names = new Set(
    turned.map(({ entries: [entry] }) => `${entry!.mark} ${entry!.field}`),
  )
  for (const [form] of pairs) {
    const [entry] = form.entries
    if (form.kind === 'label' && names.has(`${entry!.mark} ${entry!.field}`))
      pairs.delete(form)
  }

  const ways: Way[] = []
  const corners = new Map<
    string,
    readonly [from: readonly number[], aim: readonly number[]]
  >()
  const lost = new Map<string, readonly number[]>()
  /** Adds a way, and returns whether the shape moves. */
  const add = (way: Omit<Way, 'now'>): boolean => {
    const { aim, from, to } = way
    const isNear = (value: number, i: number) =>
      Math.abs(value - to[i]!) < 0.005
    if (from.every(isNear) && aim.every(isNear)) return false
    ways.push(way as Way)
    return true
  }
  const outside = placesOf(scene, forms, olds, pairs)
  const isFlow = (form: Form) =>
    !last &&
    !scene.disc!.wheel &&
    scene.kind === 'Flow chart' &&
    form.kind !== 'tick'
  for (const form of forms) {
    const old = pairs.get(form)
    const isMoved =
      old &&
      form.kind === 'line' &&
      (!isLike(form, old) ||
        !!old.names ||
        `${namesOf(form)}` !== `${namesOf(old)}`)
    const joined = isMoved ? joinLoops(form, old) : undefined
    if (joined) {
      const { names, text, ...way } = joined
      // A loop that stands still keeps its own numbers.
      if (add(way)) Object.assign(form, { names, text })
      joined.names.forEach((name, i) => {
        const [line] = form.entries[0]!.id!
        const at = (numbers: readonly number[]) =>
          numbers.slice(i * 2, i * 2 + 2)
        corners.set(`${line} ${name}`, [at(joined.from), at(joined.aim)])
        lost.set(`${line} ${name}`, at(joined.to))
      })
      continue
    }
    if (isMoved) pairs.delete(form)
    else if (old) {
      add({ aim: old.aim, form, from: old.now, to: form.to })
      continue
    }
    if (
      form.kind === 'other' ||
      isFlow(form) ||
      (!last && form.kind === 'tick')
    )
      continue
    const corner =
      form.kind === 'point' && corners.get(form.entries[0]!.id!.join(' '))
    const [from, aim] = corner
      ? [rideOf(form, corner[0]), rideOf(form, corner[1])]
      : [outside(form, false), outside(form, false, 'aim')]
    add({ aim, form, from, to: form.to })
  }
  const kept = new Set(pairs.values())
  const gone = olds.filter((form) => form.kind !== 'other' && !kept.has(form))
  for (const form of gone) {
    const corner =
      form.kind === 'point' && lost.get(form.entries[0]!.id!.join(' '))
    const to = corner ? rideOf(form, corner) : outside(form, true)
    add({ aim: form.aim, form, from: form.now, to })
  }
  return { gone, pairs, ways }
}

function namesOf(form: Form) {
  const { entries } = form
  return entries.map(({ id }) => id![1])
}

/** Returns the numbers of a point without a size at a corner of its loop. */
function rideOf(form: Form, at: readonly number[]) {
  return form.now.map((_, i) =>
    i === form.now.length - 1 ? 0 : placeIn(form, i, at),
  )
}

/**
 * Moves the slices, the loops, the trees, the funnels, and the flows of a chart without straight
 * axes, in `motion({ turn })`. Without it, such a chart stands still.
 */
export const turn: Turn = { find, open }

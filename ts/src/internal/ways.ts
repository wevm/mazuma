/**
 * @module Finds the way of each shape: from an old place, or from where it
 * enters or leaves.
 */
import type * as Morph from '../Morph.js'
import type * as Scene from '../Scene.js'
import * as Ghost from './ghost.js'
import { isLike, open } from './identity.js'
import type { Form, Key } from './identity.js'
import type * as Progress from './progress.js'
import { everyOf } from './scene.js'

/** The numbers of a shape on their way. */
export type Way = Progress.Way & {
  /** Changes the place of a frame, such as a point that rides on its line. */
  readonly change?: ((way: Way, seconds: number) => void) | undefined
  readonly form: Form
}

/**
 * The start of a motion. A mark with its own function changes the ways of its
 * shapes.
 */
export type Start = {
  /** The picture. */
  readonly element: Element
  readonly forms: readonly Form[]
  /** The old shapes that leave. */
  readonly gone: Form[]
  /** The old shape of each new one. A chart that appears has none. */
  readonly old: ReadonlyMap<Form, Form> | undefined
  readonly spring: Progress.Progress
  readonly ways: Way[]
}

/** The shapes of a drawing, with their places on the axes of the other one. */
export type Side = {
  /** The box of each value on the other axes. */
  readonly boxes: ReadonlyMap<string, Scene.Rect>
  readonly ghosts: ReadonlyMap<string, Form>
  readonly scene: Scene.Scene
}

/** The way of a line with other points, and the attributes that hold them. */
export type Joined = Omit<Way, 'now'> & { readonly text?: string | undefined }

/** The ways of all shapes, and the old shapes without a new one. */
export type Found = {
  readonly gone: Form[]
  /** The old shape of each new one. */
  readonly pairs: ReadonlyMap<Form, Form>
  readonly ways: Way[]
}

/**
 * The largest distance between a label and its place on the axis, in pixels.
 */
const near = 12

/** Returns the ways of all shapes, and the old shapes without a new one. */
export function find(
  forms: readonly Form[],
  scene: Scene.Scene,
  olds: readonly Form[],
  last?: Scene.Scene,
  key?: Key,
  morph?: Morph.Morph,
): Found {
  const enter = cast(scene, last, key)
  // A chart that appears has no shapes that leave.
  const leave = last ? cast(last, scene, key) : enter
  const free = new Map(olds.map((form) => [form.name, form]))
  const lines = new Map<unknown, Way>()
  const names = new Map(forms.map((form) => [form.name, form]))
  const pairs = new Map<Form, Form>()
  const ways: Way[] = []
  const add = ({ text, ...own }: Joined) => {
    if (isStill(own)) return
    const way = { ...own, now: own.from }
    const { form } = way
    ways.push(way)
    // A shape that stands still keeps its own numbers.
    if (text) form.text = text
    if (form.kind === 'line')
      for (const entry of form.entries) lines.set(entry, way)
  }
  for (const form of forms) {
    const { entries, kind, name, to } = form
    const place = enter.ghosts.get(name) ?? form
    const old =
      (kind !== 'tick' && free.get(name)) ||
      [...free.values()].find(
        (own) =>
          isTwin(form, own, place) && (kind === 'tick' || !names.has(own.name)),
      )
    const hasRows = old && rowsOf(form) === rowsOf(old)
    const joined =
      kind === 'line' &&
      old &&
      !hasRows &&
      morph?.join?.(form, old, enter, leave)
    // Rows in another order would tangle a line, so it moves from place to
    // place.
    const isPlain = old && isLike(form, old)
    if (old && (joined || isPlain || kind !== 'line')) {
      free.delete(old.name)
      pairs.set(form, old)
    }
    // The lines of a chart that appears show their true shape, and a growing
    // window shows them.
    else if (kind === 'other' || (!last && (kind === 'tick' || isLine(form))))
      continue
    const from = isPlain ? old.now : outside(form, enter)
    const line = kind === 'point' && !hasRows && lines.get(entries[0])
    const change =
      morph?.ride && line
        ? (way: Way) => morph.ride?.(way, line, scene.isLevel)
        : undefined
    add({ aim: isPlain ? old.aim : from, change, form, from, to, ...joined })
  }
  const gone = [...free.values()].filter(({ kind }) => kind !== 'other')
  for (const form of gone)
    add({ aim: form.aim, form, from: form.now, to: outside(form, leave) })
  return { gone, pairs, ways }
}

/**
 * Returns whether a shape without an old one of its name takes the place of
 * another old one. `place` is the new shape on the old axes.
 */
function isTwin(form: Form, old: Form, place: Form): boolean {
  const {
    entries: [entry],
    kind,
    tag,
  } = form
  if (old.kind !== kind || old.tag !== tag) return false
  // The dots without a common row have only their order in common.
  if (kind !== 'tick')
    return entry?.kind === 'dot' && old.entries[0]?.id?.[0] === entry.id?.[0]
  // An axis can write one word twice, and a gridline has no name. Their places
  // count.
  return place.to
    .slice(0, 2)
    .every((at, i) => Math.abs(at - (old.to[i] ?? at)) < near)
}

/** Returns whether a shape starts at its goal, and without a speed. */
export function isStill(way: Omit<Way, 'now'>): boolean {
  const { aim, from, to } = way
  return [aim, from].every((list) =>
    list.every((value, i) => Math.abs(value - (to[i] ?? value)) < 0.005),
  )
}

/** Returns whether a shape is a line, or a point on it. */
export function isLine(form: Form): boolean {
  const {
    entries: [entry],
    kind,
  } = form
  return kind === 'line' || (kind === 'point' && !entry?.shape)
}

function cast(
  scene: Scene.Scene,
  other: Scene.Scene | undefined,
  key?: Key,
): Side {
  const ghost = Ghost.draw(scene, key, other)
  return {
    boxes: new Map(
      everyOf(ghost).flatMap(({ box, id }) => (box ? [[`${id}`, box]] : [])),
    ),
    ghosts: new Map(open(ghost).map((form) => [form.name, form])),
    scene,
  }
}

/** Returns the numbers of a shape before it enters, or after it leaves. */
function outside(form: Form, side: Side): readonly number[] {
  const { boxes, ghosts } = side
  const {
    entries: [entry],
    keys,
    kind,
    name,
    now,
    tag,
  } = form
  // A point without a size has all of its numbers in its center.
  if (kind === 'point' && entry?.box) {
    const box = boxes.get(`${entry.id}`) ?? entry.box
    const [x, y, width, height] = box
    const middle = (_: number, i: number) => {
      if (keys[i] === 'r') return 0
      return i % 2 ? y + height / 2 : x + width / 2
    }
    return [...now.slice(0, -5).map(middle), ...box, 0]
  }

  const ghost = ghosts.get(name)
  let shade = kind === 'bar' && tag === 'path' ? 1 : 0
  // Two sets of labels on one axis take turns, because they can lie on each
  // other.
  if (kind === 'tick' && tag === 'text') shade = -1
  return [...(isLike(form, ghost) ? ghost : form).now.slice(0, -1), shade]
}

/** Returns the names of the values that a shape shows. */
function rowsOf(form: Form): string {
  const { entries } = form
  return `${entries.map(({ id }) => id)}`
}

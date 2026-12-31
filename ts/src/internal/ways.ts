/** @module Finds the way of each shape: from an old place, or from where it enters or leaves. */
import * as Ghost from './ghost.js'
import { type Form, isLike, type Key, open } from './identity.js'
import { everyOf } from './scene.js'
import type * as Progress from './progress.js'
import type { Rect, Scene } from './types.js'

/** The numbers of a shape on their way. */
export type Way = Progress.Way & {
  /** Changes the place of a frame, such as a point that rides on its line. */
  readonly change?: ((way: Way, seconds: number) => void) | undefined
  readonly form: Form
}

/** The start of a motion. A mark with its own function changes the ways of its shapes. */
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
  readonly boxes: ReadonlyMap<string, Rect>
  readonly ghosts: ReadonlyMap<string, Form>
  readonly scene: Scene
}

/** The way of a line with other points, and the attributes that hold them. */
type Joined = Omit<Way, 'now'> & { readonly text?: string }

/** Moves lines whose rows change. */
export type Morph = {
  /** Joins two lines. It returns nothing for rows in another order, because they tangle a line. */
  readonly join: (
    form: Form,
    old: Form,
    next: Side,
    last: Side,
  ) => Joined | undefined
  /** Moves a point to its line. */
  readonly ride: (way: Way, line: Way, isLevel?: boolean) => void
}

/** Moves charts without straight axes. The function `turn` has another way for each shape. */
export type Turn = {
  /** Returns the ways of all shapes, and the old shapes without a new one. */
  readonly find: (
    forms: readonly Form[],
    scene: Scene,
    olds: readonly Form[],
    last?: Scene,
  ) => ReturnType<typeof find>
  /** Reads the shapes of a scene, with a name for each of them. */
  readonly open: (scene: Scene, picture?: Element, key?: Key) => readonly Form[]
}

/** The largest distance between a label and its place on the axis, in pixels. */
const near = 12

function cast(scene: Scene, other: Scene | undefined, key?: Key): Side {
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
  if (kind === 'point') {
    const box = boxes.get(`${entry!.id}`) ?? entry!.box!
    const middle = (i: number) => box[i]! + box[i + 2]! / 2
    return [
      ...now.slice(0, -5).map((_, i) => (keys[i] === 'r' ? 0 : middle(i % 2))),
      ...box,
      0,
    ]
  }
  const ghost = ghosts.get(name)
  // Two sets of labels on one axis take turns, because they can lie on each other.
  const shade =
    kind === 'bar' && tag === 'path'
      ? 1
      : kind === 'tick' && tag === 'text'
        ? -1
        : 0
  return [...(isLike(form, ghost) ? ghost : form).now.slice(0, -1), shade]
}

/** Returns the ways of all shapes, and the old shapes without a new one. */
export function find(
  forms: readonly Form[],
  scene: Scene,
  olds: readonly Form[],
  last?: Scene,
  key?: Key,
  morph?: Morph,
): {
  readonly gone: Form[]
  readonly pairs: ReadonlyMap<Form, Form>
  readonly ways: Way[]
} {
  const enter = cast(scene, last, key)
  const leave = last && cast(last, scene, key)
  const free = new Map(olds.map((form) => [form.name, form]))
  const lines = new Map<unknown, Way>()
  const names = new Map(forms.map((form) => [form.name, form]))
  const pairs = new Map<Form, Form>()
  const ways: Way[] = []
  const add = ({ text, ...own }: Joined) => {
    const way = own as Way
    const { aim, form, from, to } = way
    const isNear = (value: number, i: number) =>
      Math.abs(value - to[i]!) < 0.005
    if (from.every(isNear) && aim.every(isNear)) return
    ways.push(way)
    // A shape that stands still keeps its own numbers.
    if (text) form.text = text
    if (form.kind === 'line')
      for (const entry of form.entries) lines.set(entry, way)
  }
  for (const form of forms) {
    const { entries, kind, name, tag, to } = form
    // An axis can write one word twice, and a gridline has no name. Their places count.
    const place = (enter.ghosts.get(name) ?? form).to
    const isTwin = (own: Form) =>
      own.kind === kind &&
      own.tag === tag &&
      (kind === 'tick'
        ? [0, 1].every((i) => Math.abs(own.to[i]! - place[i]!) < near)
        : // The dots without a common row have only their order in common.
          entries[0]?.kind === 'dot' &&
          !names.has(own.name) &&
          own.entries[0]!.id![0] === entries[0].id![0])
    const old =
      (kind !== 'tick' && free.get(name)) || [...free.values()].find(isTwin)
    const hasRows = old && isSame(form, old)
    const joined =
      kind === 'line' &&
      old &&
      !hasRows &&
      morph?.join(form, old, enter, leave!)
    // Rows in another order would tangle a line, so it moves from place to place.
    const isPlain = old && isLike(form, old)
    if (old && (joined || isPlain || kind !== 'line')) {
      free.delete(old.name)
      pairs.set(form, old)
    }
    // The lines of a chart that appears show their true shape, and a growing window shows them.
    else if (kind === 'other' || (!last && (kind === 'tick' || isLine(form))))
      continue
    const from = isPlain ? old.now : outside(form, enter)
    const line =
      kind === 'point' && !hasRows ? lines.get(entries[0]) : undefined
    const change = line && ((way: Way) => morph!.ride(way, line, scene.isLevel))
    add({ aim: isPlain ? old.aim : from, change, form, from, to, ...joined })
  }
  const gone = [...free.values()].filter(({ kind }) => kind !== 'other')
  for (const form of gone)
    add({ aim: form.aim, form, from: form.now, to: outside(form, leave!) })
  return { gone, pairs, ways }
}

/** Whether both shapes show the same rows. */
function isSame(...forms: readonly [Form, Form]) {
  const [a, b] = forms.map(({ entries }) => entries.map(({ id }) => id).join())
  return a === b
}

/** Whether a shape is a line, or a point on it. */
export function isLine(form: Form): boolean {
  const {
    entries: [entry],
    kind,
  } = form
  return kind === 'line' || (kind === 'point' && !entry!.shape)
}

/** @module Moves the shapes of one mark with a function. */
import type * as Mark from '../Mark.js'
import type * as Scene from '../Scene.js'
import type * as Drawn from './drawn.js'
import { put, shadeOf, wordsOf } from './identity.js'
import type { Form } from './identity.js'
import * as Numbers from './numbers.js'
import type { Start, Way } from './ways.js'

/** The most shapes that one shape can become. */
const shapesMax = 8

/** A shape that remembers which mark drew it. */
export type Own = Scene.Shape & { mover?: number | undefined }

/**
 * Moves the shapes of a mark with its function. A shape without a result at the
 * start keeps the motion of the chart. `mover` is the number of the mark.
 */
export function replace<shape extends Mark.Moved>(
  scene: Scene.Scene,
  start: Start,
  mover: number,
  move: (moment: Mark.Moment<shape>) => shape | readonly shape[] | undefined,
): void {
  const { forms, gone, old, ways } = start
  const {
    disc: { center } = {},
    plot: [x, y, width, height],
  } = scene
  const all = [...forms, ...gone].filter(
    ({ shape }) => (shape as Own).mover === mover,
  )
  for (const [index, form] of all.entries()) {
    const isGone = gone.includes(form)
    const before = isGone ? form : old?.get(form)
    const moment = {
      center: center && ([center[0], center[1]] as const),
      count: all.length,
      from: before && (describe(before, before.now) as shape),
      index,
      isEntry: !old,
      plot: { height, width, x, y },
      to: isGone ? undefined : (describe(form, form.to) as shape),
    }
    if (!move({ ...moment, progress: 0 })) continue

    // Without the function, a line can have more points on its way than at its
    // goal.
    if (form.kind === 'line' && !isGone)
      form.text = form.element?.getAttribute('d') ?? form.text
    const show = (progress: number) =>
      [move({ ...moment, progress })].flat() as readonly Mark.Moved[]
    // The way keeps its object, because the points of a line ride on it.
    const way = ways.find((way) => way.form === form)
    const own = drive(form, before, show, start)
    if (way) Object.assign(way, own)
    else ways.push(own)
  }
}

/** Returns the way of a shape that follows a function. */
function drive(
  form: Form,
  before: Form | undefined,
  show: (progress: number) => readonly Mark.Moved[],
  start: Start,
): Way {
  const { element: picture, gone, spring } = start
  const shapes = [form]
  /**
   * The opacity of the old shape. A function does not know that another motion
   * faded it.
   */
  const faded = before ? shadeOf(before.now) : 1
  let first: number | undefined
  const { to } = form
  const from = [...to.slice(0, -1), 0]
  const change = (way: Way, seconds: number) => {
    const progress = spring.shareAt(seconds)
    const found = show(progress).filter(Boolean).slice(0, shapesMax)
    while (form.element && shapes.length < found.length) {
      const element = form.element.cloneNode() as SVGElement
      // The next motion lets a copy fade, so no other shape can have its name.
      // The function of the app never receives it again.
      const { own } = form.shape as Drawn.Own
      const copy: Form = {
        ...form,
        element,
        kind: 'rule',
        name: `${Math.random()}`,
        outer: element,
        shape: Object.assign([...form.shape] as unknown as Scene.Shape, {
          own,
        }),
      }
      picture.append(element)
      gone.push(copy)
      shapes.push(copy)
    }
    for (const [i, shape] of shapes.entries()) {
      const own = found[i]
      let shade = own ? Numbers.clamp(own.opacity ?? 1, 0, 1) : 0
      if (!i) {
        first ??= shade
        const share = first > faded ? faded / first : 1
        shade *= share + (1 - share) * progress
      }
      const numbers = own ? encode(form, own) : shape.now.slice(0, -1)
      // The next motion starts from here, and without a speed.
      shape.now = shape.aim = [...numbers, shade]
      const { element } = shape
      if (element) {
        element.removeAttribute('clip-path')
        element.style.opacity = `${shade}`
      }
      put(shape, shape.now)
    }
    Object.assign(way, {
      aim: form.now,
      from: form.now,
      now: form.now,
      to: form.now,
    })
  }
  return { aim: to, change, form, from, now: from, to }
}

/** Describes a shape for a function. */
function describe(form: Form, numbers: readonly number[]): Mark.Moved {
  const { entries, keys, kind } = form
  const opacity = shadeOf(numbers)
  if (kind === 'point') {
    const { center, radius } = pointOf(form, numbers)
    const [x, y] = center
    return { diameter: radius * 2, opacity, x, y }
  }
  if (isSlice(form)) {
    const [start = 0, end = 0, inner = 0, outer = 0, x = 0, y = 0] = numbers
    return { end, inner, opacity, outer, start, x, y }
  }
  if (kind === 'bar') {
    const [x = 0, y = 0, width = 0, height = 0] = numbers.slice(-5)
    return { height, opacity, width, x, y }
  }
  if (kind === 'line') {
    const count = numbers.length - 1 - entries.length * 4
    const points = Array.from({ length: count / 2 }, (_, i) => {
      const [x = 0, y = 0] = numbers.slice(i * 2, i * 2 + 2)
      return [x, y] as const
    })
    return { opacity, points }
  }
  return {
    opacity,
    ...Object.fromEntries(keys.map((key, i) => [key, numbers[i]])),
  } as Mark.Moved.Rule
}

/**
 * Returns the center of a point, and the largest distance of one of its numbers
 * from there.
 */
function pointOf(form: Form, numbers: readonly number[]) {
  const { keys } = form
  const [left = 0, top = 0, width = 0, height = 0] = numbers.slice(-5)
  const [x, y] = [left + width / 2, top + height / 2]
  const far = numbers.slice(0, -5).map((at, i) => {
    if (keys[i] === 'r') return at
    return Math.abs(at - (i % 2 ? y : x))
  })
  return { center: [x, y] as const, radius: Math.max(...far) }
}

/** Returns whether the numbers of a shape are the ones of a slice. */
function isSlice(form: Form) {
  const {
    entries: [entry],
    kind,
    write,
  } = form
  return kind === 'bar' && !!write && !!entry?.slice
}

/** Turns a shape of a function into numbers, without the opacity. */
function encode(form: Form, moved: Mark.Moved): readonly number[] {
  const { entries, keys, kind, to } = form
  if ('points' in moved)
    return [...moved.points.flat(), ...to.slice(-1 - entries.length * 4, -1)]
  if ('inner' in moved) {
    const { end, inner, outer, start, x, y } = moved
    return [start, end, inner, outer, x, y]
  }
  if ('x1' in moved) return keys.map((key) => moved[key as 'x1'])
  const home = to.slice(-5, -1)
  if ('diameter' in moved) {
    const { diameter, x, y } = moved
    const {
      center: [left, top],
      radius,
    } = pointOf(form, to)
    const share = diameter / 2 / radius
    const numbers = to.slice(0, -5).map((at, i) => {
      if (keys[i] === 'r') return at * share
      return i % 2 ? y + (at - top) * share : x + (at - left) * share
    })
    const [, , width = 0, height = 0] = home
    return [...numbers, x - width / 2, y - height / 2, width, height]
  }
  const box = [moved.x, moved.y, moved.width, moved.height]
  if (kind !== 'bar' || form.tag === 'rect') return [...box, ...box]
  return [...stretch(form, home, box), ...box]
}

/** Moves the outline of a bar to another box. Its corners keep their radius. */
function stretch(
  form: Form,
  home: readonly number[],
  box: readonly number[],
): readonly number[] {
  const [x = 0, y = 0, width = 0, height = 0] = home
  const [left = 0, top = 0, wide = 0, high = 0] = box
  let [isArc, start] = [false, 0]
  return wordsOf(form)
    .slice(0, -1)
    .map((word, i) => {
      const value = form.to[i] ?? 0
      if (/[A-Z]/.test(word)) [isArc, start] = [word.endsWith('A'), i]
      const place = i - start
      // An arc has two radii and three flags before its end.
      if (isArc && place < 5) return value
      const [at, size, to, length] =
        (isArc ? place - 5 : place) % 2
          ? [y, height, top, high]
          : [x, width, left, wide]
      const isNear = value - at < size / 2
      const away = Math.min(isNear ? value - at : at + size - value, length / 2)
      return isNear ? to + away : to + length - away
    })
}

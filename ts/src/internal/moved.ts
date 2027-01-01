/** @module Moves the shapes of one mark with a function. */
import type * as Mark from '../Mark.js'
import type * as Scene from '../Scene.js'
import type * as Drawn from './drawn.js'
import { put, wordsOf } from './identity.js'
import type { Form } from './identity.js'
import * as Numbers from './numbers.js'
import type { Start, Way } from './ways.js'

/** The most shapes that one shape can become. */
const shapesMax = 8

/** A shape that remembers which mark drew it. */
export type Own = Scene.Shape & { mover?: number | undefined }

/** Returns the way of a shape that follows a function. */
export function drive(
  form: Form,
  before: Form | undefined,
  show: (progress: number) => Mark.Moved[],
  start: Start,
): Way {
  const { element: picture, gone, spring } = start
  const shapes = [form]
  /**
   * The opacity of the old shape. A function does not know that another motion
   * faded it.
   */
  const faded = before?.now.at(-1) ?? 1
  let first: number | undefined
  const [from, aim, to] = [[...form.to.slice(0, -1), 0], form.to, form.to]
  const change = (way: Way, seconds: number) => {
    const [progress] = spring.place(
      { aim: [0], from: [0], now: [], to: [1] },
      seconds,
    ) as [number]
    const found = show(progress).filter(Boolean).slice(0, shapesMax)
    while (shapes.length < found.length) {
      const element = form.element!.cloneNode() as SVGElement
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
      shape.element!.removeAttribute('clip-path')
      shape.element!.style.opacity = `${shade}`
      put(shape, shape.now)
    }
    Object.assign(way, {
      aim: form.now,
      from: form.now,
      now: form.now,
      to: form.now,
    })
  }
  return { aim, change, form, from, now: from, to }
}

/** Describes a shape for a function. */
export function describe(form: Form, numbers: readonly number[]): Mark.Moved {
  const { entries, keys, kind } = form
  const opacity = numbers.at(-1)!
  const [x = 0, y = 0, width = 0, height = 0] = numbers.slice(-5)
  if (kind === 'point') {
    const { center, radius } = pointOf(form, numbers)
    return { diameter: radius * 2, opacity, x: center[0], y: center[1] }
  }
  if (isSlice(form)) {
    const [start, end, inner, outer, x, y] = numbers as [
      number,
      number,
      number,
      number,
      number,
      number,
    ]
    return { end, inner, opacity, outer, start, x, y }
  }
  if (kind === 'bar') return { height, opacity, width, x, y }
  if (kind === 'line') {
    const count = numbers.length - 1 - entries.length * 4
    const points = Array.from(
      { length: count / 2 },
      (_, i) => [numbers[i * 2]!, numbers[i * 2 + 1]!] as const,
    )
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
  const center = [left + width / 2, top + height / 2] as const
  const far = numbers
    .slice(0, -5)
    .map((at, i) => (keys[i] === 'r' ? at : Math.abs(at - center[i % 2]!)))
  return { center, radius: Math.max(...far) }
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
    const { center, radius } = pointOf(form, to)
    const share = diameter / 2 / radius
    const numbers = to
      .slice(0, -5)
      .map((at, i) =>
        keys[i] === 'r'
          ? at * share
          : [x, y][i % 2]! + (at - center[i % 2]!) * share,
      )
    const [, , width, height] = home as [number, number, number, number]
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
  let [isArc, start] = [false, 0]
  const words = wordsOf(form)
  return form.to.slice(0, words.length - 1).map((value, i) => {
    if (/[A-Z]/.test(words[i]!)) [isArc, start] = [words[i]!.endsWith('A'), i]
    const place = i - start
    // An arc has two radii and three flags before its end.
    if (isArc && place < 5) return value
    const axis = (isArc ? place - 5 : place) % 2
    const [at, size, to, length] = [
      home[axis]!,
      home[axis + 2]!,
      box[axis]!,
      box[axis + 2]!,
    ]
    const isNear = value - at < size / 2
    const away = Math.min(isNear ? value - at : at + size - value, length / 2)
    return isNear ? to + away : to + length - away
  })
}

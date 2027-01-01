/** @module Runs the frames of a motion, from one picture to the next one. */
import type * as Morph from '../Morph.js'
import type * as Motion from '../Motion.js'
import type * as Scene from '../Scene.js'
import { make } from './dom.js'
import type { Moment, Own } from './drawn.js'
import * as Identity from './identity.js'
import { read, shadeOf } from './identity.js'
import * as Numbers from './numbers.js'
import * as Progress from './progress.js'
import * as Ways from './ways.js'

/** The space around the plot where a mark is visible, in pixels. */
const margin = 6

/** A picture on the page. */
export type Picture = {
  /** The area that cuts the marks at the ends of the base axis. */
  readonly clip: Element
  readonly element: Element
  readonly forms: readonly Identity.Form[]
  /** The time of its last frame in milliseconds. */
  readonly last?: number | undefined
  readonly scene: Scene.Scene
}

/**
 * Reads the shapes of a picture. Its height and the window over its lines move
 * as they do.
 */
export function open(
  scene: Scene.Scene,
  element: Element,
  key?: Identity.Key,
  turn?: Morph.Round,
): Picture {
  const {
    height,
    isLevel,
    sources: [source],
    width,
  } = scene
  const [start = 0, end = width] = [...(source?.[0].range ?? [])].sort(
    (a, b) => a - b,
  )
  const [from, long] = [start - margin, end - start + margin * 2]
  const box = isLevel
    ? { y: from, width, height: long }
    : { x: from, height, width: long }
  const id = `mz-${Math.random().toString(36).slice(2)}`
  const clip = make(['clipPath', { id }])
  const area = make(['rect', box])
  clip.append(area)
  // A chart without straight axes has no positions that name its values.
  if (!scene.disc?.wheel === !scene.disc) Identity.name(scene, key)
  return {
    clip,
    element,
    forms: [
      read(
        'window',
        ['rect', isLevel ? { height: long } : { width: long }],
        area,
      ),
      read('size', ['svg', { height }], element as SVGElement),
      ...(scene.disc && turn
        ? turn.open(scene, element, key)
        : Identity.open(scene, element)),
    ],
    scene,
  }
}

/**
 * Moves one picture to the next one. It returns a function that stops the
 * frames, and that returns the picture with its present numbers and their
 * speed. Without a shape that moves, it returns nothing.
 */
export function play(options: play.Options): (() => Picture) | undefined {
  const {
    clock,
    curve,
    delay = 0,
    follow,
    next,
    old,
    seconds,
    settle,
  } = options
  const { forms, scene } = next
  const spring = Progress.create(seconds, curve)
  const found = start(options, spring)
  if (!found) return undefined
  const { gone, ways } = found
  const owns = [...forms, ...gone].filter(({ shape }) => (shape as Own).own)
  let [first, frame, last, time] = [0, 0, old?.last ?? 0, 0]
  let free: (() => void) | undefined
  let isOver = false
  const paint = () => {
    for (const way of ways) {
      way.now = spring.place(way, time)
      way.change?.(way, time)
      Identity.put(way.form, way.now)
    }
    const motion = { isEntry: !old, progress: spring.shareAt(time) }
    for (const form of owns)
      redraw(form, { isGone: gone.includes(form), motion, scene })
    follow()
    for (const { form, from, now, to } of ways)
      if (form.element && shadeOf(from) + shadeOf(to) < 2) {
        const shade = Numbers.px(Math.max(shadeOf(now), 0))
        form.element.style.cssText += `;transition:none;opacity:${shade}`
      }
  }
  const step = (now: number) => {
    // The first frame starts the time, because a page can be busy before it.
    first ||= Math.max(last || now, now - 50)
    last = now
    time = Math.max((now - first) / 1000 - delay, 0)
    if (time >= spring.end) return settle()
    paint()
    frame = requestAnimationFrame(step)
  }
  paint()
  if (!clock) frame = requestAnimationFrame(step)
  else
    free = clock((share) => {
      if (isOver || !(share >= 0)) return
      time = share * spring.end
      paint()
    })
  return () => {
    isOver = true
    cancelAnimationFrame(frame)
    free?.()
    for (const way of ways)
      Object.assign(way.form, {
        aim: Progress.aimOf(way, spring, time),
        now: way.now,
      })
    return { ...next, forms: [...gone, ...forms], last }
  }
}

export declare namespace play {
  type Options = {
    readonly clock?: Motion.Clock | undefined
    readonly curve?: ((time: number) => number) | undefined
    readonly delay?: number | undefined
    /** Runs after each frame, when the values have their places. */
    readonly follow: () => void
    readonly key?: Identity.Key | undefined
    readonly morph?: Morph.Lines | undefined
    readonly next: Picture
    readonly old: Picture | undefined
    readonly seconds: number
    /** Draws the end. */
    readonly settle: () => void
    readonly turn?: Morph.Round | undefined
  }
}

/**
 * Finds the ways of all shapes, and adds the ones that leave to the picture.
 * Without a shape that moves, it returns nothing.
 */
function start(
  options: play.Options,
  spring: Progress.Progress,
): Ways.Found | undefined {
  const { key, morph, next, old, turn } = options
  const { clip, element, forms, scene } = next
  const find = (scene.disc && turn?.find) || Ways.find
  const olds = old?.forms ?? []
  const found = find(forms, scene, olds, old?.scene, key, morph)
  const { gone, pairs, ways } = found
  const [form] = forms
  // The lines of a chart that appears show their true shape, and a growing
  // window shows them.
  if (form && !old && forms.some(Ways.isLine))
    ways.push({ aim: [0, 1], form, from: [0, 1], now: [], to: form.to })
  for (const drive of scene.drives ?? [])
    drive({ ...found, element, forms, old: old && pairs, spring })
  if (!ways[0]) return undefined

  // Later, the ends of the base axis cut the marks that come from outside of
  // the plot.
  const isMark = ({ entries, tag }: Identity.Form) =>
    entries[0] && tag !== 'text'
  for (const { element } of [...forms, ...gone].filter(
    old ? isMark : Ways.isLine,
  ))
    element?.setAttribute('clip-path', `url(#${clip.id})`)
  // The gradients of the old shapes are in the old picture.
  if (old && gone[0]) element.append(...old.element.querySelectorAll('defs'))
  element.append(clip, ...gone.flatMap(({ outer = [] }) => outer))
  return found
}

/**
 * Draws an own shape again. A shape without content belongs to React, and React
 * fills it.
 */
function redraw(
  form: Identity.Form,
  moment: Omit<Moment, 'attributes' | 'element'>,
): void {
  const { element, keys, shape } = form
  if (!element) return
  // A shape that stands still has no numbers of its own.
  const attributes: Scene.Attributes = {}
  for (const key of keys) {
    const text = element.getAttribute(key)
    if (text !== null) attributes[key] = key === 'd' ? text : Number(text)
  }
  const next = (shape as Own).own?.draw({ ...moment, attributes, element })
  if (typeof next?.[2] === 'object')
    element.replaceChildren(...next[2].map(make))
}

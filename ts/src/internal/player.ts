/** @module Runs the frames of a motion, from one picture to the next one. */
import { make } from './dom.js'
import type { Moment, Own } from './drawn.js'
import * as Identity from './identity.js'
import * as Numbers from './numbers.js'
import * as Progress from './progress.js'
import type { Scene } from './types.js'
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
  readonly last?: number
  readonly scene: Scene
}

/** Reads the shapes of a picture. Its height and the window over its lines move as they do. */
export function open(
  scene: Scene,
  element: Element,
  key?: Identity.Key,
  turn?: Ways.Turn,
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
  const id = `sg-${Math.random().toString(36).slice(2)}`
  const clip = make(['clipPath', { id }, [['rect', box]]])
  const add = (
    name: string,
    own: Element,
    attributes: Record<string, number>,
  ) =>
    Identity.read(
      name,
      [own.tagName, attributes],
      'other',
      [],
      own as SVGElement,
    )
  // A chart without straight axes has no positions that name its values.
  if (!scene.disc?.wheel === !scene.disc) Identity.name(scene, key)
  return {
    clip,
    element,
    forms: [
      add(
        'window',
        clip.firstElementChild!,
        isLevel ? { height: long } : { width: long },
      ),
      add('size', element, { height }),
      ...(scene.disc
        ? turn!.open(scene, element, key)
        : Identity.open(scene, element)),
    ],
    scene,
  }
}

/**
 * Moves the progress of a motion in place of the time. It receives a function that shows a share of
 * the motion, from 0 to 1, and it returns a function that removes its listeners.
 */
export type Clock = (show: (share: number) => void) => () => void

/** Draws an own shape again. A shape without content belongs to React, and React fills it. */
function redraw(
  form: Identity.Form,
  moment: Omit<Moment, 'attributes' | 'element'>,
): void {
  const { element, keys, shape } = form
  // A shape that stands still has no numbers of its own.
  const attributes = Object.fromEntries(
    keys.flatMap((key) => {
      const text = element!.getAttribute(key)
      return text === null ? [] : [[key, key === 'd' ? text : Number(text)]]
    }),
  )
  const next = (shape as Own).own!.draw({
    ...moment,
    attributes,
    element: element!,
  })
  if (typeof next?.[2] === 'object')
    element!.replaceChildren(...next[2].map(make))
}

/**
 * Moves one picture to the next one. It returns a function that stops the frames, and that returns
 * the picture with its present numbers and their speed. Without a shape that moves, it returns
 * nothing.
 */
export function play(options: play.Options): (() => Picture) | undefined {
  const {
    clock,
    curve,
    delay = 0,
    follow,
    key,
    morph,
    next,
    old,
    seconds,
    settle,
    turn,
  } = options
  const { clip, element, forms, scene } = next
  const spring = Progress.create(seconds, curve)
  const find = scene.disc ? turn!.find : Ways.find
  const { gone, pairs, ways } = find(
    forms,
    scene,
    old?.forms ?? [],
    old?.scene,
    key,
    morph,
  )
  const lines = forms.filter(Ways.isLine)
  const [form] = forms as [Identity.Form]
  // The lines of a chart that appears show their true shape, and a growing window shows them.
  if (!old && lines[0])
    ways.push({ aim: [0, 1], form, from: [0, 1], now: [], to: form.to })
  for (const drive of scene.drives ?? [])
    drive({ element, forms, gone, old: old && pairs, spring, ways })
  if (!ways[0]) return undefined

  // Later, the ends of the base axis cut the marks that come from outside of the plot.
  const isMark = ({ entries, tag }: Identity.Form) =>
    entries[0] && tag !== 'text'
  const cuts = old ? [...forms, ...gone].filter(isMark) : lines
  for (const { element } of cuts)
    element!.setAttribute('clip-path', `url(#${clip.id})`)
  // The gradients of the old shapes are in the old picture.
  if (gone[0]) element.append(...old!.element.querySelectorAll('defs'))
  element.append(clip, ...gone.map(({ outer }) => outer!))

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
    const [progress] = spring.place(
      { aim: [0], from: [0], now: [], to: [1] },
      time,
    )
    const motion = { isEntry: !old, progress: progress! }
    for (const form of owns)
      redraw(form, { isGone: gone.includes(form), motion, scene })
    follow()
    for (const {
      form: { element },
      from,
      now,
      to,
    } of ways)
      if (from.at(-1)! + to.at(-1)! < 2)
        element!.style.cssText += `;transition:none;opacity:${Numbers.px(Math.max(now.at(-1)!, 0))}`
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
    readonly clock?: Clock | undefined
    readonly curve?: ((time: number) => number) | undefined
    readonly delay?: number | undefined
    /** Runs after each frame, when the values have their places. */
    readonly follow: () => void
    readonly key?: Identity.Key | undefined
    readonly morph?: Ways.Morph | undefined
    readonly next: Picture
    readonly old: Picture | undefined
    readonly seconds: number
    /** Draws the end. */
    readonly settle: () => void
    readonly turn?: Ways.Turn | undefined
  }
}

/** @module Moves the marks from one drawing to the next one. */
import type * as Chart from './Chart.js'
import type * as Morph from './Morph.js'
import type * as Scene from './Scene.js'
import type { Zooming } from './internal/cut.js'
import type { Key } from './internal/identity.js'
import * as Numbers from './internal/numbers.js'
import * as Player from './internal/player.js'
import { entriesOf } from './internal/scene.js'

/**
 * Moves the progress of a motion in place of the time. It receives a function
 * that shows a share of the motion, from 0 to 1, and it returns a function that
 * removes its listeners.
 */
export type Clock = (show: (share: number) => void) => () => void

/** The start or the end of a motion. */
export type Moving = {
  /** Whether the chart appears with this motion, and does not change. */
  readonly isEntry: boolean
  /** Whether the motion starts. At its end, this is `false`. */
  readonly isMoving: boolean
}

/** The most values and the most shapes of a chart that moves. */
const valuesMax = 1_000
const shapesMax = 2_500
/** The longest motion in seconds. */
const secondsMax = 10

/**
 * Moves the marks when the chart appears, and when it has new data. With
 * `Parts.explore`, it comes last, because a range of the reader changes each
 * new drawing first.
 *
 * A chart with more than 1,000 values or 2,500 shapes shows its end at once. A
 * reader who prefers reduced motion also sees the end at once.
 *
 * @example
 * ```ts
 * import { Chart, Marks, Parts } from 'mazuma'
 *
 * const marks = [Marks.bar({ x: 'month', y: 'revenue' })]
 * const chart = Chart.mount(document.body, {
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks,
 *   parts: [Parts.tooltip(), Parts.motion({ key: 'month' })],
 * })
 * // The bar of February moves to its new place.
 * chart.update({ data: [{ month: 'Feb', revenue: 44600 }], marks })
 * ```
 *
 * @param options - How long the marks move, and what they follow.
 * @returns A part for `parts` of a chart.
 */
export function create(options: create.Options = {}): Chart.Part {
  return (stage) => {
    const { key, morph, onMotion } = options
    const { destroy, root } = stage
    let isEntry = false
    let keep: ReturnType<typeof keepActive> | undefined
    let last: Drawing | undefined
    let seconds = 0
    let stop: ReturnType<typeof Player.play>
    const tell = (isMoving: boolean) => onMotion?.({ isEntry, isMoving })
    const follow = () => {
      keep?.(seconds)
      // Only the first step has the seconds of its way.
      seconds = 0
    }
    const settle = () => {
      if (!stop) return
      stop()
      stop = undefined
      stage.draw()
      tell(false)
    }
    stage.destroy = () => {
      settle()
      destroy()
    }

    return () => {
      // Every part has started now, so this one can stand before the tooltip.
      keep ??= keepActive(stage)
      const { scene } = stage
      const element = root.lastElementChild
      const before = last
      if (!element || before?.scene === scene) return
      last = { element, scene }
      // A new width does not start a motion, and it does not end one. A picture
      // from a server is on the page already, and it does not enter.
      const isStill = before
        ? scene.data === before.scene.data &&
          scene.marks === before.scene.marks &&
          !(stop && scene.width !== before.scene.width)
        : stage.isDrawn
      seconds = secondsOf(scene, options, before ? 'update' : 'enter')
      const old = stop?.()
      stop = undefined
      if (seconds && !isStill && canMove(root, morph, scene, before?.scene))
        stop = Player.play({
          ...options,
          follow,
          next: Player.open(scene, element, key, morph),
          old:
            old ??
            (before && Player.open(before.scene, before.element, key, morph)),
          seconds,
          settle,
        })
      // The new picture can be the one that the last motion showed at this
      // moment.
      if (!old && !stop) return
      isEntry = !before
      tell(!!stop)
    }
  }
}

export declare namespace create {
  type Options = {
    /**
     * Moves the progress in place of the time, such as the scroll position of
     * the page.
     */
    readonly clock?: Clock | undefined
    /**
     * Turns a share of the time into a share of the way, such as `Ease.ease`.
     * Without it, a spring moves the marks, and it does not bounce.
     */
    readonly ease?: ((time: number) => number) | undefined
    /** Seconds before the first step. @default 0 */
    readonly delay?: number | undefined
    /** Seconds for the marks to enter, or `false`. @default 0.32 */
    readonly enter?: boolean | number | undefined
    /**
     * The field that names a row, or a function that does. A mark keeps its
     * name when rows arrive, leave, or change their order. Without it, the
     * position on the base axis is the name.
     */
    readonly key?: Key | undefined
    /**
     * Moves more than bars and points: `Morph.lines` for lines whose rows
     * arrive or leave, and `Morph.round` for the marks without straight axes.
     * `{ ...Morph.lines, ...Morph.round }` holds both. Without it, such a line
     * fades, and such a mark stands still.
     */
    readonly morph?: Morph.Morph | undefined
    /** Receives the start and the end of each motion. */
    readonly onMotion?: ((moving: Moving) => void) | undefined
    /**
     * Seconds for the marks to move to new values, or `false`.
     * @default 0.32
     */
    readonly update?: boolean | number | undefined
  }
}

/**
 * Returns a function that keeps the tooltip on the marks after each step of a
 * motion.
 */
function keepActive(stage: Chart.Stage): (seconds: number) => void {
  const { select } = stage
  let active = -1
  if (select) stage.select = (index, row) => select((active = index), row)
  return (seconds) => {
    if (stage.follow) stage.follow(seconds)
    else if (active >= 0) select?.(active)
  }
}

/** A scene with its picture on the page. */
type Drawing = { readonly element: Element; readonly scene: Scene.Scene }

/** Returns the seconds of a motion, from the option or from the theme. */
function secondsOf(
  scene: Scene.Scene,
  options: create.Options,
  name: 'enter' | 'update',
): number {
  const { [name]: own = true } = options
  const preset = scene.theme.sizes?.motion?.[name] ?? 0.32
  return Numbers.clamp(own === true ? preset : Number(own), 0, secondsMax)
}

/** Returns whether a chart has few enough shapes, and a reader sees it. */
function canMove(
  root: Element,
  morph: Morph.Morph | undefined,
  scene: Scene.Scene,
  before = scene,
): boolean {
  const { bottom, left, right, top } = root.getBoundingClientRect()
  return (
    !document.hidden &&
    bottom >= 0 &&
    top < innerHeight &&
    right > left &&
    !matchMedia('(prefers-reduced-motion:reduce)').matches &&
    // The numbers of a circle have no straight way, and nothing joins a circle
    // and straight axes.
    [before, scene].every(
      (own) =>
        (!own.disc || morph?.open) &&
        !own.disc === !scene.disc &&
        // A gesture must not wait for a motion, so a frame of a zoom is still.
        !(own.zoom as Partial<Zooming> | undefined)?.view?.player &&
        !entriesOf(own)[valuesMax] &&
        !own.shapes[shapesMax],
    )
  )
}

/** @module Moves the marks from one drawing to the next one. */
import type * as Chart from './Chart.js'
import type * as Morph from './Morph.js'
import type * as Scene from './Scene.js'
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

/** Whether a motion starts or ends, and whether the chart appears with it. */
export type Moving = { readonly isEntry: boolean; readonly isMoving: boolean }
/** The most values and the most shapes of a chart that moves. */
const valuesMax = 1_000
const shapesMax = 2_500
/** The longest motion in seconds. */
const secondsMax = 10

/**
 * Moves the marks when the chart appears, and when it has new data. With
 * `Explore.create`, it comes last, because a range of the reader changes each
 * new drawing first.
 */
export function create(options: create.Options = {}): Chart.Part {
  return (stage) => {
    const { key, onMotion, turn } = options
    const { destroy, root } = stage
    let active = -1
    let isEntry = false
    let last:
      | { readonly element: Element; readonly scene: Scene.Scene }
      | undefined
    let seconds = 0
    let select: typeof stage.select
    let stop: ReturnType<typeof Player.play>
    const tell = (isMoving: boolean) => onMotion?.({ isEntry, isMoving })

    /**
     * Keeps the tooltip on the marks. The first step has the seconds of its
     * way.
     */
    const follow = () => {
      if (stage.follow) stage.follow(seconds)
      else if (active >= 0) select!(active)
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
      if (!select && stage.select) {
        select = stage.select
        stage.select = (index, row) => select!((active = index), row)
      }
      const { scene } = stage
      const { element, scene: before } = last ?? {}
      if (before === scene) return
      last = { element: root.lastElementChild!, scene }
      const isSame = scene.data === before?.data && scene.marks === before.marks
      // A new width does not start a motion, and it does not end one. A picture
      // from a server is on the page already, and it does not enter.
      const isStill = before
        ? isSame && !(stop && scene.width !== before.width)
        : stage.isDrawn
      const name = before ? 'update' : 'enter'
      const { [name]: own = true } = options
      const preset = scene.theme.sizes?.motion?.[name] ?? 0.32
      seconds = Numbers.clamp(
        own === true ? preset : Number(own),
        0,
        secondsMax,
      )
      const wasMoving = !!stop
      const old = stop?.()
      stop = undefined
      if (
        seconds &&
        !isStill &&
        canMove(root, before ? [before, scene] : [scene], turn)
      )
        stop = Player.play({
          ...options,
          follow,
          next: Player.open(scene, last.element, key, turn),
          old: old ?? (before && Player.open(before, element!, key, turn)),
          seconds,
          settle,
        })
      // The new picture can be the one that the last motion showed at this
      // moment.
      if (!wasMoving && !stop) return
      isEntry = !before
      tell(!!stop)
    }
  }
}

export declare namespace create {
  type Options = {
    readonly clock?: Clock | undefined
    /**
     * Turns a share of the time into a share of the way, such as `Ease.ease`.
     * Without it, a spring moves the marks, and it does not bounce.
     */
    readonly curve?: ((time: number) => number) | undefined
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
     * Moves the lines whose rows arrive or leave. Without it, such a line
     * fades.
     */
    readonly morph?: Morph.Lines | undefined
    /** Receives the start and the end of each motion. */
    readonly onMotion?: ((moving: Moving) => void) | undefined
    /**
     * Moves the marks without straight axes. Without it, such a chart stands
     * still.
     */
    readonly turn?: Morph.Round | undefined
    /**
     * Seconds for the marks to move to new values, or `false`.
     * @default 0.32
     */
    readonly update?: boolean | number | undefined
  }
}

/**
 * Returns whether a scene is a frame of a zoom. A gesture must not wait for a
 * motion.
 */
function isFrame(scene: Scene.Scene) {
  const { zoom } = scene
  return !!(
    zoom as
      | { readonly view?: { readonly player?: object | undefined } | undefined }
      | undefined
  )?.view?.player
}

/** Returns whether a chart has few enough shapes, and a reader sees it. */
function canMove(
  root: Element,
  scenes: readonly Scene.Scene[],
  turn: Morph.Round | undefined,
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
    scenes.every(
      (scene) =>
        (!scene.disc || turn) &&
        !scene.disc === !scenes[0]!.disc &&
        !isFrame(scene) &&
        !entriesOf(scene)[valuesMax] &&
        !scene.shapes[shapesMax],
    )
  )
}

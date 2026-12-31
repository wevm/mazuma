/** @module Runs the frames of a motion, and keeps the tooltip on the marks. */
import type { Motion } from '../motion.js'
import type { State } from './client.js'
import { clamp } from './dom.js'
import type * as Page from './page.js'
import * as Panel from './panel.js'
import type { Track } from './shape.js'
import type { Way } from './stage.js'
import type * as Tween from './tween.js'

/** The longest motion, and the longest delay, in seconds. */
export const secondsMax = 10

export type Run = {
  /** Ends the frames and the listeners. The picture stays as it is. */
  end: () => void
  /** The time of the last frame in milliseconds. */
  last?: number | undefined
  seconds: number
  readonly tracks: readonly Track[]
  readonly tween: Tween.Tween
}

/** Returns the numbers of a track at one moment. They stay between its three ends. */
export function at(progress: Tween.Progress, track: Pick<Track, 'aim' | 'from' | 'to'>): number[] {
  const { drift, share } = progress
  return track.from.map((value, i) => {
    const start = value + (track.aim[i]! - value) * drift
    return start + (track.to[i]! - start) * share
  })
}

/** Returns where a shape would come to rest by its speed, between its last place and its goal. */
export function aimOf(run: Run, { aim, from, now, to }: Track): readonly number[] {
  const { seconds, tween } = run
  const moment = 0.001
  const past = at(tween.at(Math.max(seconds - moment, 0)), { aim, from, to })
  return now.map((value, i) => {
    const speed = (value - past[i]!) / moment
    const ends = [from[i]!, aim[i]!, to[i]!]
    return clamp(value + speed / tween.rate, Math.min(...ends), Math.max(...ends))
  })
}

/** The longest time between two frames that a motion makes up for, in milliseconds. */
const gapMax = 50

export declare namespace play {
  type Options = {
    readonly isEntry: boolean
    /** The time of the last frame of a motion that this one replaces. */
    readonly last?: number | undefined
    readonly motion: Motion
    readonly page: Page.Page
    readonly paint: (progress: Tween.Progress) => void
    /** Puts the picture of the core back. */
    readonly rest: () => void
    readonly run: Run
  }
}

/** Runs the frames of a motion, until its end or until another drawing. */
export function play(options: play.Options): void {
  const { isEntry, last, motion, page, paint, rest, run } = options
  const { clock, delay = 0 } = motion
  const { tween } = run
  const client = page.client!
  const { destroy } = client
  const wait = clamp(delay, 0, secondsMax)
  const tell = (isMoving: boolean) => page.options.onMotion?.({ isEntry, isMoving })
  let isOver = false
  let frame = 0
  let first: number | undefined
  let free = () => {}

  run.end = () => {
    isOver = true
    cancelAnimationFrame(frame)
    free()
    page.settle = undefined
    Object.assign(client, { destroy })
  }
  const finish = () => {
    run.end()
    rest()
    tell(false)
  }
  const step = (now: number) => {
    // The first frame starts the time, because a page can be busy before it.
    first ??= last === undefined ? now : Math.max(last, now - gapMax)
    run.last = now
    run.seconds = Math.max((now - first) / 1000 - wait, 0)
    if (run.seconds >= tween.end) return finish()
    paint(tween.at(run.seconds))
    frame = requestAnimationFrame(step)
  }
  page.settle = finish
  Object.assign(client, {
    destroy() {
      finish()
      destroy()
    },
  })

  paint(tween.at(0))
  tell(true)
  // The application can draw again or leave in this call.
  if (isOver) return
  if (!clock) {
    frame = requestAnimationFrame(step)
    return
  }
  const stop = clock((share) => {
    if (isOver || Number.isNaN(share)) return
    run.seconds = clamp(share, 0, 1) * tween.end
    const progress = tween.at(run.seconds)
    paint(share < 1 ? progress : { ...progress, share: 1 })
  })
  if (isOver) stop()
  else free = stop
}

/** Where the tooltip of each chart is. Each frame draws the points on the lines again. */
const places = new WeakMap<State, readonly number[]>()

/** Remembers where the tooltip goes, for a chart that draws its marks under it. */
export function watch(state: State): void {
  const way = state.way as (Way & { readonly isWatched?: boolean }) | undefined
  if (!way || way.isWatched) return
  const paint = (stage: Parameters<Way['paint']>[0], place: readonly number[]) => {
    places.set(state, place)
    way.paint(stage, place)
  }
  state.way = Object.assign({}, way, { isWatched: true, paint })
}

/** Moves what the tooltip shows on the marks. */
export function follow(state: State): void {
  watch(state)
  const { way } = state
  state.curves.clear()
  if (!way || state.at === null || !state.data.panel) return
  Panel.lift(state)
  way.lift?.(state)
  for (const copy of [...state.lifted.children]) copy.removeAttribute('clip-path')
  const place = places.get(state)
  if (place) way.paint(state, place)
}

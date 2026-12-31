/**
 * Moves the range of a chart. The core draws each frame, because the ticks, the labels, and the
 * other axes depend on the range.
 * @module
 */
import type { Client, Zoomed } from './client.js'
import type { Data } from './data.js'
import * as Frame from './frame.js'
import * as Motion from './motion.js'
import type * as Page from './page.js'
import * as Range from './range.js'

/** What the gestures and the brush read and call. */
export type Explorer = {
  axes: readonly Range.Axis[]
  readonly client: Client
  /** Where the handles are. They stay under the finger when the range snaps to rows. */
  handles?: Range.Ends | undefined
  readonly motion: Motion.Motion
  readonly root: HTMLElement
}

export type State = Explorer & {
  /**
   * The ranges of this gesture, and the last one before it. The application knows them, and can
   * send them back late.
   */
  echoes: (readonly Range.Ends[])[]
  frame: number
  /** Whether the picture is a frame without the values of the tooltip. */
  isBusy: boolean
  /** Whether another chart moves this one. It then tells the group nothing. */
  isFollowing: boolean
  /** Whether a finger or a pointer holds the chart. */
  isHeld: boolean
  /** The time of the last frame. */
  last: number
  readonly page: Page.Page
  paint: () => void
  /** The active row before the gesture. */
  row?: number | undefined
  /** The last range that the application knows. */
  said: string
  timer?: ReturnType<typeof setTimeout> | undefined
  /** What draws a frame. A chart from a server loads it with the first gesture. */
  tools?: Page.Tools
}

/** The number of ranges that an application can send back late. */
const echoesMax = 32

const isStill = () => matchMedia('(prefers-reduced-motion:reduce)').matches

export const dataOf = (explorer: Explorer): Data => explorer.client.data()

/** Returns where the handles of the brush are, as shares of the full range. */
export const handlesOf = (explorer: Explorer): Range.Ends =>
  explorer.handles ?? explorer.motion.position[0]!

/** Returns whether the chart shows all of its data, now or at the end of its way. */
export const isWhole = ({ motion }: Explorer) => motion.goal.every(Range.isFull)

/** Keeps the frames simple until `release`. */
export function hold(explorer: Explorer): void {
  const state = explorer as State
  clearTimeout(state.timer)
  state.isHeld = true
}

/** Ends a gesture, after a time in milliseconds. The chart then draws with all of its values. */
export function release(explorer: Explorer, delay = 0): void {
  const state = explorer as State
  clearTimeout(state.timer)
  state.isHeld = delay > 0
  if (delay) state.timer = setTimeout(() => release(state), delay)
  else if (state.isBusy) wake(state)
}

/** Moves to new ranges. `seconds` is the time of the way, and 0 jumps. */
export function move(explorer: Explorer, goal: readonly Range.Ends[], seconds = 0): void {
  const state = explorer as State
  const { motion } = state
  state.isFollowing = false
  state.handles = undefined
  if (Range.isSame(goal, motion.goal)) return
  begin(state)
  if (!seconds || isStill()) Motion.rest(motion, goal)
  else Object.assign(motion, { goal, rate: (2 * Math.PI) / seconds })
  state.paint()
  wake(state)
}

function wake(state: State): void {
  state.frame ||= requestAnimationFrame((now) => step(state, now))
}

/** Remembers the active row, and loads the core for the first frame. */
function begin(state: State): void {
  const { client } = state
  if (state.isBusy) return
  // The hand of the reader wins over a motion of the data.
  state.page.settle?.()
  state.isBusy = true
  state.row = client.active()?.item.row
  state.last = performance.now()
  state.motion.shown = dataOf(state).zoom?.goals ?? []
  prepare(state)
}

/** Loads the core, and then draws the frame that waits for it. */
export function prepare(state: State): void {
  if (state.tools) return
  const load = async () => {
    state.tools = await Frame.load(state.page)
    if (state.isBusy) wake(state)
  }
  load().catch(reportError)
}

/** Moves everything by one step, and draws a frame. */
function step(state: State, now: number): void {
  const { axes, motion, page, root, tools } = state
  state.frame = 0
  if (page.isGone || !root.isConnected) return
  const seconds = Math.max(0, Math.min((now - state.last) / 1000, 0.05))
  state.last = now
  let moves = Motion.step(motion, seconds)
  if (tools) {
    pause(state.client)
    Frame.draw(tools, page, { ...Range.write(axes, motion.position), shown: motion.shown })
    const { motion: times, zoom } = dataOf(state)
    const share = isStill() ? 1 : 1 - Math.exp((-2 * Math.PI * seconds) / times[0])
    moves = Motion.follow(motion, zoom?.goals ?? [], share) || moves
  }
  state.paint()
  report(state, true)
  if (moves) wake(state)
  else if (!state.isHeld) finish(state)
}

/** Stops the tooltip until `refresh`, because the picture and the values do not belong together. */
function pause({ select, state }: Client): void {
  select(null)
  state.spring.stop()
  Object.assign(state, { kind: undefined, way: undefined })
}

/** Draws the chart with all of its values, and returns to the active row. */
async function finish(state: State): Promise<void> {
  const { axes, client, motion, page } = state
  page.view = Range.write(axes, motion.position)
  await page.draw().catch(reportError)
  // Another gesture can begin while the chart draws.
  if (page.isGone || state.frame || state.isHeld) return
  state.isBusy = false
  report(state, false)
  // The application can send the last range back after the next gesture begins.
  state.echoes = state.echoes.slice(-1)
  const { stops } = dataOf(state)
  const at = stops.findIndex((stop) => stop[4].some((value) => value[3] === state.row))
  if (at >= 0) client.select(at)
}

/** Describes the range for an application. */
export function describe(state: State, isMoving = state.isBusy): Zoomed {
  const { axes, motion } = state
  const ends = Range.describe(axes, motion.position, !!dataOf(state).zoom?.snap)
  return { isMoving, isZoomed: !isWhole(state), ...ends }
}

/** Tells the application and the linked charts about a new range. */
function report(state: State, isMoving: boolean): void {
  const { echoes, page } = state
  const zoomed = describe(state, isMoving)
  const text = JSON.stringify(zoomed)
  if (text === state.said) return
  state.said = text
  if (echoes.push(parse(state, zoomed)) > echoesMax) echoes.shift()
  page.options.onZoom?.(zoomed)
  if (!state.isFollowing) page.link?.(zoomed)
}

/** Reads a range from an application. */
export const parse = (state: State, range: unknown) =>
  Range.parse(dataOf(state), state.axes, state.motion.goal, range)

/** Reads the data of a new drawing. A gesture keeps its values when the data changes. */
export function renew(state: State): void {
  const { axes: before, motion } = state
  const { axes, ends } = Range.read(dataOf(state))
  state.axes = axes
  const isMoving = (state.frame || state.isHeld) && before.length === axes.length
  const keep = (all: readonly Range.Ends[]) =>
    all.map((own, i) => {
      const values = Range.toValues(before[i]!, own)
      return Range.fit(axes[i]!, Range.toShares(axes[i]!, values))
    })
  // A share means another value on another axis, so the known ranges follow the data as well.
  const isKnown =
    before.length === axes.length && axes.every(({ key }, i) => key === before[i]!.key)
  state.echoes = isKnown ? state.echoes.map(keep) : []
  // At rest, the core decides. It can move the ends to rows.
  if (!isMoving) Motion.rest(motion, ends)
  else Object.assign(motion, { goal: keep(motion.goal), position: keep(motion.position) })
  state.paint()
}

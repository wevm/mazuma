/**
 * Starts zoom. A page loads this module with its first chart that has it.
 * @module
 */
import type { Chart } from '../chart.js'
import * as Explorer from './explorer.js'
import * as Gestures from './gestures.js'
import * as Motion from './motion.js'
import * as Page from './page.js'
import * as Range from './range.js'

/** The time in milliseconds after which a chart stops to wait for the one that it follows. */
const followMs = 300

/** Returns the range that a chart asks for, as JSON. */
function rangeOf(chart: Page.Page['chart']): string {
  const { zoom } = (typeof chart === 'string' ? JSON.parse(chart) : (chart ?? {})) as Chart
  return JSON.stringify((typeof zoom === 'object' && zoom.range) || null)
}

/** Drops the range of the reader when the application asks for another one. */
function watch({ page }: Explorer.State): void {
  const { draw } = page
  let { chart } = page
  let range = rangeOf(chart)
  page.draw = () => {
    if (chart !== page.chart) {
      const next = rangeOf(page.chart)
      if (next !== range) page.view = undefined
      range = next
    }
    chart = page.chart
    return draw()
  }
}

/** Starts zoom for a chart on the page. */
export function start(page: Page.Page): void {
  const client = page.client!
  const { destroy, refresh } = client
  const { axes, ends } = Range.read(client.data())
  const motion: Motion.Motion = { goal: ends, position: ends, rate: 0, shown: [], speed: [] }
  Motion.rest(motion, ends)
  const state: Explorer.State = {
    axes,
    client,
    echoes: [],
    frame: 0,
    isBusy: false,
    isFollowing: false,
    isHeld: false,
    last: 0,
    motion,
    page,
    paint: () => {},
    root: Page.find(page.host)!,
    said: '',
  }
  const parts = Gestures.create(state)
  state.paint = parts.paint
  state.said = JSON.stringify(Explorer.describe(state))
  watch(state)
  // A chart that the browser drew has its core already.
  if (page.tools) Explorer.prepare(state)

  page.follow = (range, isMoving) => {
    Explorer.move(state, Explorer.parse(state, range))
    state.isFollowing = true
    // The other chart can leave the page in the middle of a gesture, so the wait has an end.
    if (state.isBusy) Explorer.release(state, isMoving ? followMs : 0)
  }
  page.zoom = (range) => {
    if (range === undefined) return Explorer.describe(state)
    const goal = Explorer.parse(state, range)
    const isEcho = state.isBusy && state.echoes.some((ends) => Range.isSame(ends, goal))
    if (!isEcho) Explorer.move(state, goal, client.data().motion[0])
    return Explorer.describe(state)
  }
  Object.assign(client, {
    destroy() {
      cancelAnimationFrame(state.frame)
      clearTimeout(state.timer)
      parts.destroy()
      destroy()
    },
    refresh() {
      refresh()
      Explorer.renew(state)
    },
  })
  parts.paint()
}

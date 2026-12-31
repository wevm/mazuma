/** @module Tells an application about the events of a chart, and what each of them points at. */
import type { Active, Part, Stage } from './chart.js'
import { ownersOf } from './internal/owner.js'
import { type Place, placeOf, shapesAt } from './internal/pointer.js'

type Point = readonly [x: number, y: number]

/** What an event of a chart points at. */
export type Pointed = {
  /** The position that the panel shows. */
  readonly active: Active | undefined
  /** The shape below the pointer. It is absent beside all shapes. */
  readonly mark: Pointed.Mark | undefined
  /** The pointer, or the first finger, in pixels of the element. It is absent for a key. */
  readonly point: Point | undefined
  /** The pointer, or each finger on the screen. */
  readonly points: readonly Point[]
}

export declare namespace Pointed {
  type Mark = {
    /** The place of the mark among the marks with data. */
    readonly index: number
    /** The name of its series. */
    readonly name: string
    /** The place of its row. It is absent for a line with many rows. */
    readonly row: number | undefined
    /** The place of its series in the legend. */
    readonly series: number
  }
}

type Events = HTMLElementEventMap

/** Returns what a shape of the picture shows. A part of the frame shows nothing. */
function markOf(stage: Stage, at: number): Pointed.Mark | undefined {
  const { scene } = stage
  const { data, series, sources } = scene
  const [entry, other] = ownersOf(scene, at)
  if (!entry) return undefined
  // A slice, a node, and a link have no source of their own.
  const isPart = entry.index !== undefined
  const index = isPart
    ? entry.mark!
    : sources.findIndex(([, , all]) => all.includes(entry))
  const rows = sources[index]?.[5] ?? data
  return {
    index,
    name: series[entry.series]?.name ?? '',
    row: other ? undefined : (entry.index ?? rows.indexOf(entry.row)),
    series: entry.series,
  }
}

/** Reads what an event points at. */
function read(stage: Stage, event: Event): Pointed {
  // Firefox on a computer without a touch screen has no `TouchEvent`.
  const { touches } = event as Partial<TouchEvent>
  const places: readonly Place[] = touches
    ? [...touches]
    : event instanceof MouseEvent
      ? [event]
      : []
  const points = places.map((place) => placeOf(stage, place))
  const shapes = places[0] ? shapesAt(stage, places[0]) : []
  return {
    active: stage.active?.(),
    mark: shapes.map((at) => markOf(stage, at)).find(Boolean),
    point: points[0],
    points,
  }
}

/**
 * Listens to a chart, and moves its active position from code. It needs a panel, and it follows
 * the panel in `parts`. Each chart takes a part of its own.
 */
export function events(options: events.Options = {}): events.Reader {
  const { on = {}, onClick, onHover } = options
  let own: Stage | undefined
  const part: Part = (stage) => {
    own = stage
    const { destroy, root, select } = stage
    const listeners = new AbortController()
    stage.destroy = () => {
      own = undefined
      listeners.abort()
      destroy()
    }
    let last = ''
    stage.select = (...target) => {
      const words = select!(...target)
      const next = words && target.join()
      // A chart that left its element tells nothing more.
      if (next !== last && !listeners.signal.aborted) {
        last = next
        onHover?.(stage.active?.())
      }
      return words
    }
    const listen = (name: string, run: (event: Event) => void) =>
      root.addEventListener(name, run, listeners)
    const click = (event: Event) => {
      const active = stage.active?.()
      if (active) onClick?.(active, event)
    }
    listen('click', click)
    listen('keydown', (event) => {
      if (!onClick || !/^(Enter| )$/.test((event as KeyboardEvent).key)) return
      click(event)
      event.preventDefault()
    })
    for (const [name, run] of Object.entries(on))
      listen(name, (event) => run(read(stage, event), event as never))
  }
  return Object.assign(part, {
    active: () => own?.active?.(),
    select: (index = -1, row?: number) => void own?.select?.(index, row),
  })
}

export declare namespace events {
  type Options = {
    /** Runs on an event of the DOM, such as `contextmenu`, `dblclick`, or `touchmove`. */
    readonly on?:
      | {
          readonly [name in keyof Events]?: (
            pointed: Pointed,
            event: Events[name],
          ) => void
        }
      | undefined
    /** Runs on a click, a tap, Enter, or Space at an active position. */
    readonly onClick?: ((active: Active, event: Event) => void) | undefined
    /** Runs when the active position changes. */
    readonly onHover?: ((active: Active | undefined) => void) | undefined
  }
  /** The part of one chart. An application calls its functions after `mount`. */
  type Reader = Part & {
    /** Returns the active position. */
    readonly active: () => Active | undefined
    /** Moves to a position, or away without one. `row` is one value of the position. */
    readonly select: (index?: number, row?: number) => void
  }
}

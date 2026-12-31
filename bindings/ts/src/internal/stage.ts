/** @module The parts of a drawn chart, and the state of the client. */
import type { Chart } from '../chart.js'
import type * as Curve from './curve.js'
import type { Data, Reading, Stop } from './data.js'

/** The chart that a round one draws again, when a reader opens a branch. */
type Drawer = { chart: Chart | string | undefined; readonly draw: () => Promise<void> }

export type Stage = {
  /** The place of the active stop. */
  at: number | null
  band: Element
  cursor: Element
  /** The outlines that a point already followed. */
  curves: Curve.Cache
  data: Data
  /** Whether the panel has a place above the plot. It then never covers the data. */
  isCallout: boolean
  /** Copies of the active marks, above the veil. */
  lifted: Element
  line: Element
  panel: HTMLElement
  /** The active points of lines. */
  points: Element
  readonly root: HTMLElement
  readonly options?: { readonly page?: Drawer } | undefined
  /** The place of the active value in its stop. */
  row: number | null
  svg: SVGSVGElement
  voice: Element
  /** How the chart answers a pointer. It is absent until its module is there. */
  way?: Way | undefined
}

type Target = readonly [at: number, row: number | null]

/** What differs between a chart that shares a position, one with single marks, and a round one. */
export type Way = {
  /** Returns the goal of the cursor and of the panel for the active stop. */
  readonly find: (stage: Stage) => readonly number[]
  /** Returns where a key leads, or nothing for another key. */
  readonly fromKey: (stage: Stage, key: string) => Target | undefined
  /** Returns the stop that a pointer means, or `null` for a place without one. */
  readonly fromPoint: (stage: Stage, event: MouseEvent) => Target | null
  /** Adds what the active marks need above the veil. */
  readonly lift?: (stage: Stage) => void
  /** Opens what an event means, and returns whether there is something to open. */
  readonly open?: (stage: Stage, event: Event) => boolean
  /** Draws the cursor and the panel at one position of their way. */
  readonly paint: (stage: Stage, position: readonly number[]) => void
}

/** Returns the CSS pixels of one pixel of the drawing. */
export const scale = (stage: Stage) => stage.root.clientWidth / stage.data.size[0]

export const shape = (stage: Stage, place: number) =>
  stage.svg.children[Math.abs(place)] as SVGGraphicsElement

export const stop = (stage: Stage): Stop => stage.data.stops[stage.at!]!

/** Returns the active values, or none. */
export const readings = (stage: Stage): readonly Reading[] =>
  stage.at === null ? [] : stop(stage)[4]

/** Reads the parts and the data. `src/abi/page.blood` writes them in this order. */
export function read(root: HTMLElement) {
  const [, svg, script, cursor, panel, voice] = root.children as unknown as Element[]
  const [, band, line, lifted, points] = cursor!.children as unknown as Element[]
  const data: Data = JSON.parse(script!.textContent!)
  const most = Math.max(...data.stops.map((s) => s[4].length))
  const isShort = data.shared && data.level && most < 4 && !data.stops.some((s) => s[3])
  const room = data.plot[1] * (root.clientWidth / data.size[0])
  const isCallout = isShort && !data.round && room > (most > 1 ? 78 : 62)
  const curves: Curve.Cache = new Map()
  return { band, cursor, curves, data, isCallout, lifted, line, panel, points, svg, voice } as Stage
}

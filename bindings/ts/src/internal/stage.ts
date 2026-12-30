/** @module The parts of a drawn chart, and the state of the client. */
import type { Data, Reading, Stop } from './data.js'

export type Stage = {
  /** The place of the active stop. */
  at: number | null
  band: Element
  cursor: Element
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
  /** The place of the active value in its stop. */
  row: number | null
  svg: SVGSVGElement
  voice: Element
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
  const isCallout = isShort && room > (most > 1 ? 78 : 62)
  return { band, cursor, data, isCallout, lifted, line, panel, points, svg, voice } as Stage
}

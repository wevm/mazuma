/** @module Reads marks from the children of a chart, and draws them when a server renders. */
import * as React from 'react'
import type * as Format from '../chart.js'
import type * as Client from '../internal/client.js'
import type * as Core from '../internal/core.js'
import * as Custom from '../internal/custom.js'
import type { Active, Handlers, Named } from '../internal/pointed.js'
import * as Render from '../internal/render.js'
import type { Motion, Moving } from '../motion.js'
import { Interactive } from './interactive.js'
import * as Markup from './markup.js'

export declare namespace Chart {
  type Props = Omit<Format.Chart, 'marks' | 'tooltip'> & {
    /** The colors. `auto` follows the setting of the reader. @default 'auto' */
    readonly appearance?: Core.draw.Options['appearance']
    /** Marks, a `Tooltip`, and elements that lie on top of the chart. */
    readonly children?: React.ReactNode
    readonly className?: string | undefined
    readonly id?: string | undefined
    /** A compiled core, for a server that cannot compile at runtime. */
    readonly module?: WebAssembly.Module | undefined
    /** How the marks enter and move to new values. `false` turns it off. */
    readonly motion?: boolean | Motion | undefined
    /** Runs on events of the chart, such as `click`, `contextmenu`, or `touchmove`. */
    readonly on?: Handlers | undefined
    /** Runs on a click, a tap, Enter, or Space at an active position. */
    readonly onClick?: ((active: Active, event: Event) => void) | undefined
    /** Runs when the active position changes. */
    readonly onHover?: ((active: Active | null) => void) | undefined
    /** Runs when a reader points at a name in the legend, clicks it, or reaches it with a key. */
    readonly onLegend?: ((named: Named, event: Event) => void) | undefined
    /** Runs when the marks start to move, and when they rest. */
    readonly onMotion?: ((moving: Moving) => void) | undefined
    /** Runs when the range of a chart with `zoom` changes. */
    readonly onZoom?: ((zoomed: Client.Zoomed) => void) | undefined
    readonly style?: React.CSSProperties | undefined
  }
}

/** Draws its marks in the order of its children. */
export function Chart(props: Chart.Props): React.ReactElement {
  const { appearance, children, className, id, module, style, zoom, ...rest } = props
  const { motion, on, onClick, onHover, onLegend, onMotion, onZoom, ...own } = rest
  const { layers, marks, tooltip } = read(children)
  const events = own.events || !!(on || onLegend)
  const format: Format.Chart = { ...own, ...(events && { events }), marks, tooltip }
  const { json: plain, painters } = Custom.split(format)
  // A new range moves the chart, and any other change draws it again.
  const { range, ...options } = typeof zoom === 'object' ? zoom : {}
  const end = (value: unknown) => `${plain.slice(0, -1)},"zoom":${JSON.stringify(value)}}`
  const json = zoom ? end(options) : plain
  const chart = painters ? { ...format, zoom } : zoom ? end(zoom) : plain
  // A browser draws after it loads the core. A server draws now.
  const isServer = typeof document === 'undefined'
  const toText = (value: unknown) => {
    return typeof value === 'string' ? value : Markup.toText(value as React.ReactNode)
  }
  const html = isServer ? Render.render({ appearance, as: 'html', chart, module, toText }) : ''
  const handlers = {
    ...(on && { on }),
    ...(onClick && { onClick }),
    ...(onHover && { onHover }),
    ...(onLegend && { onLegend }),
    ...(onMotion && { onMotion }),
    ...(onZoom && { onZoom }),
  }
  return (
    <Interactive
      {...{ appearance, chart, className, html, id, json, motion, range, style }}
      {...handlers}
    >
      {layers.length > 0 ? layers : undefined}
    </Interactive>
  )
}

/** The props of a mark. In React, `shape` returns an element, or SVG as text. */
type Props<mark> = mark extends { readonly shape?: ((drawn: infer drawn) => unknown) | undefined }
  ? Omit<mark, 'shape'> & {
      readonly shape?: ((drawn: drawn) => React.ReactNode) | undefined
    }
  : mark

type Component<mark> = (props: Props<mark>) => null

export const Arc: Component<Format.Arc> = () => null
export const Area: Component<Format.Area> = () => null
export const Bar: Component<Format.Bar> = () => null
export const Cell: Component<Format.Cell> = () => null
export const Dot: Component<Format.Dot> = () => null
export const Flow: Component<Format.Flow> = () => null
export const Funnel: Component<Format.Funnel> = () => null
export const Line: Component<Format.Line> = () => null
export const Needle: Component<Format.Needle> = () => null
export const Rule: Component<Format.Rule> = () => null
export const Text: Component<Format.Text> = () => null
export const Tree: Component<Format.Tree> = () => null

/** Shows the values under the pointer. A chart without it has no tooltip. */
export const Tooltip: Component<Format.Tooltip> = () => null

/** Returns the kind of mark that a component stands for. */
function kindOf(type: unknown): Format.Mark['type'] | undefined {
  switch (type) {
    case Arc:
      return 'arc'
    case Area:
      return 'area'
    case Bar:
      return 'bar'
    case Cell:
      return 'cell'
    case Dot:
      return 'dot'
    case Flow:
      return 'flow'
    case Funnel:
      return 'funnel'
    case Line:
      return 'line'
    case Needle:
      return 'needle'
    case Rule:
      return 'rule'
    case Text:
      return 'text'
    case Tree:
      return 'tree'
    default:
      return undefined
  }
}

/** Sorts the children into marks, a tooltip, and elements on top. It opens fragments. */
function read(children: React.ReactNode) {
  const layers: React.ReactNode[] = []
  const marks: Format.Mark[] = []
  let tooltip: Format.Tooltip | boolean = false
  const queue = React.Children.toArray(children)
  for (let child = queue.shift(); child !== undefined; child = queue.shift()) {
    const element = React.isValidElement<Record<string, unknown>>(child) ? child : undefined
    const type = kindOf(element?.type)
    if (element?.type === React.Fragment)
      queue.unshift(...React.Children.toArray(element.props['children'] as React.ReactNode))
    else if (element && type) marks.push({ ...element.props, type } as Format.Mark)
    else if (element?.type === Tooltip) tooltip = { ...element.props }
    else layers.push(child)
  }
  return { layers, marks, tooltip }
}

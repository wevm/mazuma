'use client'
/** @module The part of a chart that runs in the browser, and the hooks that read it. */
import * as React from 'react'
import * as Dom from 'react-dom'
import type { Chart, Range, Ranges } from '../chart.js'
import type * as Client from '../internal/client.js'
import type * as Core from '../internal/core.js'
import type * as Custom from '../internal/custom.js'
import { paint } from '../internal/dom.js'
import type * as Page from '../internal/page.js'
import type { Active, Handlers, Pointed } from '../internal/pointed.js'
import * as View from '../internal/view.js'
import * as Scale from '../scale.js'

type Plot = {
  readonly height: number
  readonly width: number
  readonly x: number
  readonly y: number
}

type State = {
  readonly active: Active | null
  readonly view: View.View
  /** The width of the element in pixels. */
  readonly width: number
}

const Context = React.createContext<State | null>(null)

// React warns about layout effects during a server render, and a server runs neither of them.
const useDrawing = typeof document === 'undefined' ? React.useEffect : React.useLayoutEffect

export declare namespace Interactive {
  type Props = Client.attach.Options & {
    readonly appearance?: Core.draw.Options['appearance']
    /** The chart with its functions, or its JSON without one. */
    readonly chart: Chart | string
    readonly children?: React.ReactNode
    readonly className?: string | undefined
    readonly html: string
    readonly id?: string | undefined
    /** The JSON of the chart, without its range. A new one draws the chart again. */
    readonly json: string
    /** The range of the zoom. A new one moves the chart. */
    readonly range?: Range | Ranges | undefined
    readonly style?: React.CSSProperties | undefined
  }
}

/** A mark of the picture with its element. React fills the element of a shape. */
type Slot = Custom.Slot & { readonly element: Element }

/** Returns the function of a mark that belongs to a slot. */
function painterOf(chart: Chart | string, slot: Slot): Custom.Painter {
  const mark = typeof chart === 'string' ? undefined : chart.marks[slot.mark]
  return (mark ?? {}) as Custom.Painter
}

/** Writes what only a new drawing can show: the styles, and which marks have a shape. */
function describe(chart: Chart | string, slots: readonly Slot[]): string {
  return JSON.stringify(
    slots.map((slot) => {
      const { shape, style } = painterOf(chart, slot)
      return [style?.(slot.drawn), !!shape && (shape(slot.drawn) ?? null) !== null]
    }),
  )
}

/** Keeps the chart in the element `host`, and returns what the last drawing left there. */
function useView(props: Interactive.Props, host: React.RefObject<HTMLDivElement | null>) {
  const { appearance, chart, html, json, on, range } = props
  // The chart listens to these events only, so another one needs a new start.
  const events = Object.keys(on ?? {}).sort().join()
  const drawn = React.useRef({ chart, json, looks: '' })
  const latest = React.useRef(props)
  // The marks with functions. A picture from a server does not list them.
  const [slots, setSlots] = React.useState<readonly Slot[]>()
  const [state, setState] = React.useState<State | null>(null)
  latest.current = props
  const show = (view: View.View) =>
    {
    // A chart with an own width can be narrower than its host.
    const root = host.current?.querySelector('.sanguine')
    setState({ active: view.active(), view, width: root?.clientWidth ?? 0 })
  }

  const keep = (view: () => View.View, found: readonly Custom.Slot[] | undefined) => {
    const picture = host.current?.querySelector('.sanguine>svg')
    const next = found?.map((slot) => ({
      ...slot,
      element: slot.element ?? picture!.children[slot.place]!,
    }))
    if (next) drawn.current.looks = describe(drawn.current.chart, next)
    queueMicrotask(() => {
      // The browser would paint empty shapes before a later update.
      if (next?.length) Dom.flushSync(() => setSlots(next))
      else setSlots(next)
      show(view())
    })
  }

  useDrawing(() => {
    const { chart, json } = latest.current
    drawn.current = { chart, json, looks: '' }
    const view = View.create(host.current!, {
      ...listen(latest, () => show(view)),
      appearance,
      chart,
      motion: () => latest.current.motion,
      onDraw: (found) => keep(() => view, found),
      toText: () => '',
    })
    // The module for zoom arrives after the picture, and it knows the range.
    view.ready.then(() => view.zoom() && show(view), reportError)
    return () => {
      view.destroy()
      // React owns the shapes inside a picture of the browser, and it removes them now.
      if (!html) host.current?.replaceChildren()
    }
  }, [appearance, events, html])

  useDrawing(() => {
    const last = drawn.current
    if (!state || last.chart === chart) return
    // An application writes new functions in each render, so their results decide.
    drawn.current = { ...last, chart, json }
    const isPlain = typeof chart === 'string'
    if (last.json === json && (isPlain || (slots && describe(chart, slots) === last.looks))) return
    state.view.update(chart).catch(reportError)
  }, [chart, json, slots, state])

  useRange(range, state)
  return { slots, state }
}

/** Returns listeners that call the ones of the last render. `show` draws the children again. */
function listen(latest: React.RefObject<Interactive.Props>, show: () => void): Page.Options {
  const { children, on, onClick, onHover, onLegend } = latest.current
  const follow = (active: Active | null) => {
    latest.current.onHover?.(active)
    if (latest.current.children) show()
  }
  const names = Object.keys(on ?? {}) as (keyof Handlers)[]
  const run = (name: keyof Handlers) => (pointed: Pointed, event: never) =>
    (latest.current.on?.[name] as ((...args: unknown[]) => void) | undefined)?.(pointed, event)
  return {
    on: on && Object.fromEntries(names.map((name) => [name, run(name)])),
    onClick: onClick && ((...event) => latest.current.onClick?.(...event)),
    // Without a tooltip and a listener, the chart is a picture, and no key stops at it.
    onHover: children || onClick || onHover ? follow : undefined,
    onLegend: onLegend && ((...event) => latest.current.onLegend?.(...event)),
    onMotion: (moving) => latest.current.onMotion?.(moving),
    onZoom: (zoomed) => {
      latest.current.onZoom?.(zoomed)
      if (latest.current.children) show()
    },
  }
}

/** Moves the chart when the application sets another range. */
function useRange(range: Interactive.Props['range'], state: State | null): void {
  const goal = JSON.stringify(range ?? null)
  const moved = React.useRef(goal)
  useDrawing(() => {
    if (!state || moved.current === goal) return
    moved.current = goal
    state.view.zoom(range ?? null)
  }, [goal, state])
}

/** Fills the elements of the shapes that an application replaces. */
function fill(chart: Chart | string, slots: readonly Slot[]): readonly React.ReactPortal[] {
  return slots.map((slot) => {
    const shape = painterOf(chart, slot).shape?.(slot.drawn) as React.ReactNode
    const isText = typeof shape === 'string'
    const content = isText ? <g dangerouslySetInnerHTML={{ __html: shape }} /> : shape
    return Dom.createPortal(content, slot.element, String(slot.place))
  })
}

export function Interactive(props: Interactive.Props): React.ReactElement {
  const { chart, children, className, html, id, style } = props
  const host = React.useRef<HTMLDivElement>(null)
  const { slots, state } = useView(props, host)
  return (
    <div className={className} id={id} style={{ position: 'relative', ...style }}>
      <div
        // The browser does not draw during hydration, and the picture of the server stays.
        dangerouslySetInnerHTML={{ __html: html }}
        ref={host}
        suppressHydrationWarning
      />
      {slots && fill(chart, slots)}
      {children && state && (
        <div style={{ inset: 0, pointerEvents: 'none', position: 'absolute' }}>
          <Context.Provider value={state}>{children}</Context.Provider>
        </div>
      )}
    </div>
  )
}

/** Returns the range that the chart shows, and a function that moves it. */
export function useZoom(): readonly [Client.Zoomed | undefined, View.View['zoom']] {
  const { view } = useState()
  return [view.zoom(), view.zoom]
}

function useState(): State {
  const state = React.useContext(Context)
  if (!state) throw new Error('This hook works in a component inside `<Chart>`.')
  return state
}

/** Returns the position that the reader points at, or `null`. */
export function useActive(): Active | null {
  return useState().active
}

/** Returns the name and the color of each series, for a legend of an application. */
export function useSeries(): readonly { readonly color: string; readonly name: string }[] {
  const { series = [] } = useState().view.data() ?? {}
  return series.map(([name, , ink]) => ({ color: paint(ink), name }))
}

/** Returns the area of the marks in pixels of the chart. */
export function usePlot(): Plot {
  const { view, width: outer } = useState()
  const data = view.data()
  const [x, y, width, height] = data?.plot ?? [0, 0, 0, 0]
  const ratio = data ? outer / data.size[0] : 1
  return { height: height * ratio, width: width * ratio, x: x * ratio, y: y * ratio }
}

/** Returns the scale of an axis, such as `x` or `y2`, in pixels of the chart. */
export function useScale(name: string): Scale.Scale | undefined {
  const { view, width } = useState()
  return Scale.from(view.data(), name, width)
}

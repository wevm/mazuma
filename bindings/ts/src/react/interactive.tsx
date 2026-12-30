'use client'
/** @module The part of a chart that runs in the browser, and the hooks that read it. */
import * as React from 'react'
import type * as Client from '../internal/client.js'
import type * as Core from '../internal/core.js'
import * as View from '../internal/view.js'
import * as Scale from '../scale.js'

type Plot = {
  readonly height: number
  readonly width: number
  readonly x: number
  readonly y: number
}

type State = {
  readonly active: Client.Active | null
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
    readonly chart: string
    readonly children?: React.ReactNode
    readonly className?: string | undefined
    readonly html: string
    readonly id?: string | undefined
    readonly style?: React.CSSProperties | undefined
  }
}

export function Interactive(props: Interactive.Props): React.ReactElement {
  const { appearance, chart, children, className, html, id, style } = props
  const host = React.useRef<HTMLDivElement>(null)
  const drawn = React.useRef(chart)
  const latest = React.useRef(props)
  const [state, setState] = React.useState<State | null>(null)
  latest.current = props

  useDrawing(() => {
    const read = () => {
      const width = host.current?.clientWidth ?? 0
      setState({ active: view.active(), view, width })
    }
    // Without a tooltip and a listener, the chart is a picture, and no key stops at it.
    const { onClick, onHover } = latest.current
    const isLive = !!(latest.current.children || onClick || onHover)
    drawn.current = latest.current.chart
    const view = View.create(host.current!, {
      appearance,
      chart: drawn.current,
      onClick: latest.current.onClick && ((...event) => latest.current.onClick?.(...event)),
      onDraw: () => queueMicrotask(read),
      onHover: isLive
        ? (active) => {
            latest.current.onHover?.(active)
            if (latest.current.children) read()
          }
        : undefined,
    })
    return view.destroy
  }, [appearance, html])

  useDrawing(() => {
    if (!state || drawn.current === chart) return
    drawn.current = chart
    state.view.update(chart).catch(reportError)
  }, [chart, state])

  return (
    <div className={className} id={id} style={{ position: 'relative', ...style }}>
      <div
        // The browser does not draw during hydration, and the picture of the server stays.
        dangerouslySetInnerHTML={{ __html: html }}
        ref={host}
        suppressHydrationWarning
      />
      {children && state && (
        <div style={{ inset: 0, pointerEvents: 'none', position: 'absolute' }}>
          <Context.Provider value={state}>{children}</Context.Provider>
        </div>
      )}
    </div>
  )
}

function useState(): State {
  const state = React.useContext(Context)
  if (!state) throw new Error('This hook works in a component inside `<Chart>`.')
  return state
}

/** Returns the position that the reader points at, or `null`. */
export function useActive(): Client.Active | null {
  return useState().active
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

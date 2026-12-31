'use client'
/** @module A chart as a React component. A server draws its first picture. */
import { picture } from '#picture'
import * as React from 'react'
import type * as Sanguine from './chart.js'
import { mount } from './mount.js'

// React 18 warns about layout effects during a server render, and a server runs no effect.
const useDrawing = typeof document === 'undefined' ? React.useEffect : React.useLayoutEffect

export declare namespace Chart {
  type Props = {
    /**
     * The chart. A new object draws the chart again. The parts for a reader, such as `tooltip`,
     * stay the ones of the first object.
     */
    readonly chart: Sanguine.Chart
    readonly className?: string | undefined
    readonly style?: React.CSSProperties | undefined
  }
}

/** Draws a chart in a `div`, and follows its width. */
export function Chart(props: Chart.Props): React.ReactElement {
  const { chart, className, style } = props
  const host = React.useRef<HTMLDivElement>(null)
  const latest = React.useRef(chart)
  const view = React.useRef<mount.View>(null)

  useDrawing(() => {
    const own = mount(host.current!, latest.current)
    view.current = own
    return own.destroy
  }, [])
  useDrawing(() => {
    // The first drawing already shows this chart.
    if (latest.current === chart) return
    latest.current = chart
    view.current!.update(chart)
  }, [chart])

  return (
    <div
      className={className}
      // The picture of the server stays until the first drawing in the browser.
      dangerouslySetInnerHTML={{ __html: picture(chart) }}
      ref={host}
      style={style}
      suppressHydrationWarning
    />
  )
}

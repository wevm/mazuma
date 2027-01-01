/** @module The drawn chart for the components inside `<Chart>`. */
import * as React from 'react'
import type * as Chart from '../Chart.js'
import type * as Scene from '../Scene.js'

/** The chart around a component. */
export type State = {
  /** The active position, or -1. */
  readonly index: number
  readonly scene: Scene.Scene
  /**
   * The chart on the page. A server has none, and neither has the first render
   * in a browser.
   */
  readonly stage?: Chart.Stage | undefined
}

// React 18 warns about layout effects during a server render, and a server runs
// no effect.
export const useDrawing =
  typeof document === 'undefined' ? React.useEffect : React.useLayoutEffect

export const Context = React.createContext<State | undefined>(undefined)

/**
 * Returns the chart around a component: its axes, its marks, and what moves it.
 * The component renders again after each drawing, and when the active position
 * changes.
 */
export function useChart(): State {
  const state = React.useContext(Context)
  if (!state) throw new MissingChartError()
  return state
}

export declare namespace useChart {
  type ErrorType = MissingChartError
}

/** A hook of this package runs in a component outside of `<Chart>`. */
export class MissingChartError extends Error {
  override readonly name = 'React.MissingChartError'
  constructor() {
    super('This hook works in a component inside `<Chart>`.')
  }
}

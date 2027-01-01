/** @module The drawn chart for the components inside `<Chart>`. */
import * as React from 'react'
import type * as Chart from '../Chart.js'
import type * as Scene from '../Scene.js'

/** The chart around a component. */
export type State = {
  /** The active position, or -1. */
  readonly index: number
  /** What the chart draws: its axes, its values, and its shapes. */
  readonly scene: Scene.Scene
  /**
   * The chart on the page. A server has none, and neither has the first render
   * in a browser.
   */
  readonly stage?: Chart.Stage | undefined
}

/**
 * Runs an effect before the browser paints. React 18 warns about layout effects
 * during a server render, and a server runs no effect.
 *
 * @internal
 */
export const useDrawing =
  typeof document === 'undefined' ? React.useEffect : React.useLayoutEffect

/**
 * Gives the chart to the components on top of it.
 *
 * @internal
 */
export const Context = React.createContext<State | undefined>(undefined)

/**
 * Returns the chart around a component: its axes, its marks, and what moves it.
 * The component renders again after each drawing, and when the active position
 * changes.
 *
 * @example
 * ```tsx
 * import { Bar, Chart, Tooltip, useChart } from '@wevm/sanguine/react'
 *
 * function First() {
 *   const { stage } = useChart()
 *   return (
 *     <button
 *       onClick={() => stage?.select?.(0)}
 *       style={{ pointerEvents: 'auto' }}
 *       type="button"
 *     >
 *       Show the first month
 *     </button>
 *   )
 * }
 *
 * export function Revenue() {
 *   return (
 *     <Chart
 *       data={[
 *         { month: 'Jan', revenue: 41200 },
 *         { month: 'Feb', revenue: 38900 },
 *       ]}
 *     >
 *       <Bar x="month" y="revenue" />
 *       <Tooltip />
 *       <First />
 *     </Chart>
 *   )
 * }
 * ```
 *
 * @returns The drawn chart, and the active position.
 */
export function useChart(): State {
  const state = React.useContext(Context)
  if (!state) throw new MissingChartError()
  return state
}

export declare namespace useChart {
  type ErrorType = MissingChartError
}

/**
 * A hook of this package runs in a component outside of `<Chart>`.
 *
 * @example
 * ```tsx
 * import { MissingChartError, usePlot } from '@wevm/sanguine/react'
 *
 * export function Size() {
 *   try {
 *     return <output>{usePlot().width} pixels</output>
 *   } catch (error) {
 *     if (error instanceof MissingChartError) return <output>No chart</output>
 *     throw error
 *   }
 * }
 * ```
 */
export class MissingChartError extends Error {
  override readonly name = 'React.MissingChartError'
  constructor() {
    super('This hook works in a component inside `<Chart>`.')
  }
}

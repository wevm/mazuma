/**
 * @module The position that a reader points at, for a component inside
 * `<Chart>`.
 */
import type * as Chart from '../Chart.js'
import type * as Scene from '../Scene.js'
import * as Numbers from '../internal/numbers.js'
import * as Track from '../internal/track.js'
import { useChart } from './context.js'

/**
 * Returns the active position with its values. The chart needs a tooltip.
 *
 * @example
 * ```tsx
 * import { Bar, Chart, Tooltip, useActive } from '@wevm/sanguine/react'
 *
 * function Month() {
 *   return <strong>{useActive()?.title ?? 'Every month'}</strong>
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
 *       <Month />
 *     </Chart>
 *   )
 * }
 * // A pointer on the first bar writes 'Jan' on top of the chart.
 * ```
 *
 * @returns The position, or `undefined` when the reader points at none.
 */
export function useActive(): Chart.Active | undefined {
  const { index, scene, stage } = useChart()
  if (index < 0) return undefined
  return stage?.active
    ? stage.active()
    : describe(scene, index, stage?.positions[index])
}

export declare namespace useActive {
  type ErrorType = useChart.ErrorType
}

/** Describes a position for a tooltip that does not do it. */
function describe(
  scene: Scene.Scene,
  index: number,
  position: number | undefined,
): Chart.Active | undefined {
  const { isLevel, series, sources } = scene
  const items = sources.flatMap(
    ([base, values, entries, , , data = scene.data]) =>
      entries
        .filter((entry) => entry.at === position)
        .map((entry) => {
          const { row, series: place, to, value } = entry
          const { fill, name = '' } = series[place] ?? {}
          const [at, end] = [Track.px(base, entry.at), Track.px(values, to)]
          const [x, y] = isLevel ? [end, at] : [at, end]
          const text = (values.format ?? Numbers.plain)(value)
          const color = fill ? `light-dark(${fill.slice(0, 2)})` : ''
          return {
            color,
            name,
            row: data.indexOf(row),
            series: place,
            text,
            value,
            x,
            y,
          }
        }),
  )
  const [item] = items
  const [[base] = []] = sources
  if (!item || !base || position === undefined) return undefined
  return {
    index,
    item,
    items,
    title: base.scale.name(base, position),
    x: item.x,
    y: item.y,
  }
}

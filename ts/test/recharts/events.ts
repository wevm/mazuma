/// <reference types="vite/client" />
// Reads what the examples of Recharts did after events of a real mouse and of
// real fingers.

import type { Chart } from '../file.js'
import * as Convert from './convert.js'
import recorded from './events.json' with { type: 'json' }

type Place = readonly [x: number, y: number]

const files = import.meta.glob<{ readonly charts: readonly Convert.Chart[] }>(
  './golden/*.json',
  {
    eager: true,
    import: 'default',
  },
)

/** Returns the chart of an example, and the size that Recharts gave it. */
export function read(name: keyof typeof recorded) {
  const [chart] = files[`./golden/${name}.json`]!.charts
  return {
    chart: Convert.convert(chart!) as unknown as Chart,
    recorded: chart!,
  }
}

/**
 * The calls of the functions of one chart, after each action. `row` is the
 * active one.
 */
export const calls = recorded.AreaChart__AreaChartWithCustomEvents
  .steps as unknown as readonly {
  readonly at?: Place | undefined
  readonly calls: readonly {
    readonly points: readonly Place[]
    readonly row: number | null
    readonly title: string | null
    readonly type: string
  }[]
  readonly do: string
}[]

/** Whether a right click at a place opened the menu of the browser. */
export const menus = recorded.AreaChart__PreventRightClickExample
  .steps as unknown as readonly {
  readonly at: Place
  readonly isPrevented: boolean
}[]

/** The row that a click found, and the opacity of each bar after it. */
export const bars = recorded.BarChart__BarChartWithCustomizedEvent
  .steps as unknown as readonly {
  readonly at: Place
  readonly opacity: readonly number[]
  readonly row: number | null
}[]

type Text = readonly [text: string, x: number, y: number]

/** The labels beside the active values. */
export const labels = recorded.ComposedChart__TargetPriceChart
  .steps as unknown as readonly {
  readonly at: Place | null
  readonly labels: readonly Text[]
}[]

/**
 * The lines and the words of a crosshair, for a pointer and for two fingers.
 */
export type Cross = {
  readonly at?: Place | null | undefined
  readonly cross?: string | null | undefined
  readonly crosses?: readonly string[] | undefined
  readonly lines?:
    | readonly (readonly [x1: number, y1: number, x2: number, y2: number])[]
    | undefined
  readonly texts?: readonly Text[] | undefined
  readonly touches?: readonly Place[] | undefined
}

export const crosses = {
  pixels: recorded.getRelativeCoordinate__CrosshairExample.steps,
  values: recorded.useXAxisInverseDataSnapScale__DataSnapExample.steps,
  ticks: recorded.useXAxisInverseTickSnapScale__AxisTicksSnapExample.steps,
} as unknown as Readonly<
  Record<'pixels' | 'ticks' | 'values', readonly Cross[]>
>

/** The ticks that Recharts chose on the y axis of the last example. */
export const ticks =
  recorded.useXAxisInverseTickSnapScale__AxisTicksSnapExample.ticks.y

/** What a reader did in a legend, and the paint of each series after it. */
export type Named = {
  readonly do: 'click' | 'move'
  readonly fill?: Readonly<Record<string, string>> | undefined
  /** The series that lies below the others. */
  readonly lowest?: string | undefined
  readonly name: string | null
  readonly opacity?: Readonly<Record<string, number>> | undefined
}

export const legends = {
  fills: recorded.BarChart__MixBarChart.steps,
  layers: recorded.LineChart__DynamicZIndexLineChart.steps,
  opacities: recorded.Legend__LegendEffectOpacity.steps,
} as unknown as Readonly<
  Record<'fills' | 'layers' | 'opacities', readonly Named[]>
>

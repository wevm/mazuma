/// <reference types="vite/client" />
// Shows the five examples of Recharts that a reader explores, and repeats the
// recorded gestures.

import { userEvent } from 'vite-plus/test/browser'
import * as Pointer from '../browser/pointer.js'
import type { Chart } from '../file.js'

type Plot = {
  readonly height: number
  readonly width: number
  readonly x: number
  readonly y: number
}

type Row = Readonly<Record<string, number | string>>

/** The visible part of a chart. */
export type Zoomed = {
  readonly isMoving: boolean
  readonly isZoomed: boolean
  readonly x?: readonly [number, number] | undefined
}

/** A chart after a gesture. */
export type State = {
  readonly domains: readonly (readonly [number, number])[]
  /**
   * The shapes of each mark: a row with its point, or a row with its rectangle.
   */
  readonly marks: readonly {
    readonly key: string
    readonly shapes: readonly (readonly number[])[]
  }[]
  readonly plot: Plot
  /** The first and the last visible row, or the ends of an axis of numbers. */
  readonly range: readonly [number, number]
  readonly tooltip: string
}

type Gesture =
  | { readonly at: Point; readonly chart: number; readonly kind: 'hover' }
  | {
      readonly chart: number
      readonly from: Point
      readonly kind: 'drag'
      /**
       * The part of the brush below the pointer. A drag in the plot has none.
       */
      readonly part?: string | undefined
      readonly to: Point
    }
  | { readonly handle: number; readonly key: string; readonly kind: 'key' }
  | { readonly kind: 'leave' }
  | { readonly kind: 'reset' }

type Point = readonly [x: number, y: number]

export type Step = {
  readonly charts: readonly State[]
  readonly gesture?: Gesture | undefined
}

type Recording = {
  readonly charts: readonly {
    readonly data: readonly Row[]
    readonly height: number
    readonly width: number
  }[]
  readonly steps: readonly Step[]
}

const files = import.meta.glob<Recording>('./gestures/*.json', {
  eager: true,
  import: 'default',
})

export const names = Object.keys(files).map((file) =>
  file.replace(/^.*\/|\.json$/g, ''),
)

export function read(name: string): Recording {
  const recording = files[`./gestures/${name}.json`]
  if (!recording) throw new Error(`No recording has the name ${name}.`)
  return recording
}

/**
 * Returns the end of an axis from zero, as Recharts rounds it: four steps, and
 * each of them is a multiple of a twentieth of a power of ten. Sanguine rounds
 * to 1, 2, 2.5, and 5 by itself.
 */
function roundUp(most: number): number {
  const rough = most / 4
  const digits = Math.floor(Math.log10(rough)) + 1
  const unit = 10 ** digits * (digits === 1 ? 0.1 : 0.05)
  return Math.ceil(rough / unit) * unit * 4
}

/**
 * Returns the same end with steps of 1, 2, or 5, for a chart with `snap125`.
 */
function snapUp(most: number): number {
  const unit = 10 ** Math.floor(Math.log10(most / 4))
  return (
    ([1, 2, 5, 10].find((step) => step * unit >= most / 4) ?? 10) * unit * 4
  )
}

const valuesOf = (rows: readonly Row[], key: string) =>
  rows.map((row) => Number(row[key]))

/** What an example adds to its rows and its plot. */
type Example = {
  readonly marks: Chart['marks']
  /**
   * Returns the axes for the visible rows. An application of Recharts computes
   * some of them.
   */
  readonly toAxes: (
    rows: readonly Row[],
    isZoomed: boolean,
  ) => NonNullable<Chart['axes']>
  readonly sync?: Chart['sync'] | undefined
  readonly zoom?: Chart['zoom'] | undefined
}

const plain = { grid: false, hidden: true, padding: 0 } as const

function toLine(
  key: string,
  type: 'area' | 'line',
  hasBrush: boolean,
): Example {
  return {
    marks: [{ points: false, type, x: 'label', y: key }],
    sync: 'anyId',
    toAxes: (rows) => ({
      x: plain,
      y: { ...plain, domain: [0, roundUp(Math.max(...valuesOf(rows, key)))] },
    }),
    zoom: { brush: hasBrush, snap: true },
  }
}

const day = 864e5
const sync = {
  group: 'differentData',
  match: 'nearest',
  max_distance: 2 * day,
} as const
const toDays = (name: string): Example => ({
  marks: [{ name, points: false, type: 'line', x: 'date', y: 'value' }],
  sync,
  // Recharts reads the dates as names.
  toAxes: () => ({ x: { ...plain, type: 'category' }, y: plain }),
})

/**
 * The domains of the example. Its code cuts the decimals of the largest and the
 * smallest value.
 */
function toDomain(rows: readonly Row[], key: string, offset: number) {
  const values = valuesOf(rows, key)
  const [least, most] = [Math.min(...values), Math.max(...values)].map(
    Math.trunc,
  )
  return [least! - offset, most! + offset] as const
}

const examples: Readonly<Record<string, readonly Example[]>> = {
  AreaChart__SynchronizedAreaChart: ['x', 'y', 'z'].map((key) =>
    toLine(key, 'area', false),
  ),
  BarChart__BrushBarChart: [
    {
      marks: [
        { gap: 4, type: 'bar', width: 0.8, x: 'label', y: 'x' },
        { gap: 4, type: 'bar', width: 0.8, x: 'label', y: 'y' },
      ],
      toAxes: (rows) => {
        const most = Math.max(...valuesOf(rows, 'x'), ...valuesOf(rows, 'y'))
        return { x: plain, y: { ...plain, domain: [0, snapUp(most)] } }
      },
      zoom: { brush: true, snap: true },
    },
  ],
  LineChart__HighlightAndZoomLineChart: [
    {
      marks: [
        { curve: 'natural', points: false, type: 'line', x: 'name', y: 'cost' },
        {
          axis: 'y2',
          curve: 'natural',
          points: false,
          type: 'line',
          x: 'name',
          y: 'impression',
        },
      ],
      toAxes: (rows, isZoomed) => ({
        x: { ...plain, domain: ['data', 'data'], type: 'linear' },
        y: {
          ...plain,
          domain: isZoomed
            ? toDomain(rows, 'cost', 1)
            : [{ add: -1 }, { add: 1 }],
        },
        y2: {
          ...plain,
          domain: isZoomed
            ? toDomain(rows, 'impression', 50)
            : [{ add: -20 }, { add: 20 }],
        },
      }),
      zoom: { refit: false, snap: true },
    },
  ],
  LineChart__SynchronizedDifferentData: [
    toDays('Daily reading'),
    toDays('Every fifth day'),
  ],
  LineChart__SynchronizedLineChart: [
    toLine('x', 'line', false),
    toLine('y', 'line', true),
    toLine('z', 'area', false),
  ],
}

/**
 * What shows the charts. The selectors name its parts inside the element of a
 * chart.
 */
export type Host<chart> = {
  readonly grip: string
  readonly mount: (
    element: HTMLElement,
    chart: Chart,
    onZoom: (chart: chart, zoomed: Zoomed) => void,
  ) => chart
  readonly reset: string
  readonly root: string
  readonly track: string
  readonly update: (chart: chart, next: Chart) => void
}

export type Page<chart> = {
  readonly charts: readonly chart[]
  /**
   * Repeats one gesture. `next` holds the plots of Recharts after it, for the
   * same labels.
   */
  readonly run: (gesture: Gesture, next: readonly State[]) => Promise<void>
}

/**
 * Shows an example, and does what its application does when the range changes.
 */
export function show<chart>(name: string, host: Host<chart>): Page<chart> {
  const { charts: recorded, steps } = read(name)
  let plots = steps[0]!.charts.map(({ plot }) => plot)
  const draw = (i: number, zoomed?: Zoomed): Chart => {
    const { data, height, width } = recorded[i]!
    const { marks, sync, toAxes, zoom } = examples[name]![i]!
    const { x: left, y: top, ...plot } = plots[i]!
    const isNamed = 'label' in data[0]!
    // The other example counts its rows from 1.
    const [from, to] = zoomed?.x ?? [0, data.length - 1]
    const rows = data.slice(
      isNamed ? from : Math.max(from - 1, 0),
      isNamed ? to + 1 : to,
    )
    const right = width - left - plot.width
    const bottom = height - top - plot.height
    const axes = toAxes(zoomed?.isZoomed ? rows : data, !!zoomed?.isZoomed)
    const margin = { bottom, left, right, top }
    return {
      axes,
      data,
      height,
      legend: false,
      margin,
      marks,
      sync,
      width,
      zoom,
    }
  }
  const charts = recorded.map((_, i) => {
    const element = document.createElement('div')
    element.id = `chart-${i}`
    document.body.append(element)
    return host.mount(element, draw(i), (chart, zoomed) => {
      if (!zoomed.isMoving) host.update(chart, draw(i, zoomed))
    })
  })
  const run = async (gesture: Gesture, next: readonly State[]) => {
    plots = next.map(({ plot }) => plot)
    await repeat(gesture, host)
  }
  return { charts, run }
}

/** Repeats a gesture with a real pointer or a real key. */
async function repeat(
  gesture: Gesture,
  host: Pick<Host<unknown>, 'grip' | 'reset' | 'root' | 'track'>,
): Promise<void> {
  if (gesture.kind === 'leave') return Pointer.leave()
  if (gesture.kind === 'reset') return Pointer.click(`#chart-0 ${host.reset}`)
  if (gesture.kind === 'key') {
    const grips = document.querySelectorAll<HTMLElement>(host.grip)
    grips[gesture.handle]!.focus()
    await userEvent.keyboard(`{${gesture.key}}`)
    return
  }
  const chart = `#chart-${gesture.chart} ${host.root}`
  if (gesture.kind === 'hover') return Pointer.move(chart, gesture.at)
  // The brush of Sanguine has another height, and the pointer needs its middle.
  const box = document.querySelector(chart)!.getBoundingClientRect()
  const track =
    document.querySelector(`${chart} ${host.track}`)?.getBoundingClientRect() ??
    box
  const top = track.top + track.height / 2 - box.top
  const place = ([x, y]: Point): Point => [x, gesture.part ? top : y]
  await Pointer.drag(chart, place(gesture.from), place(gesture.to))
  await Pointer.leave()
}

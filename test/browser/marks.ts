// Reads the marks, the axes, and the tooltip of a chart on the page.

import type { Instance } from '@wevm/sanguine'
import type { State } from '../recharts/gestures.js'

export type Drawn = Omit<State, 'marks' | 'plot'> & {
  /** The bars as rectangles, and the points of each line. */
  readonly shapes: readonly (readonly number[])[]
}

/** Returns the points that a line passes through. */
export function pointsOf(path: Element): readonly (readonly number[])[] {
  const steps = path.getAttribute('d')?.match(/[MLC][^MLCZ]*/g) ?? []
  return steps.map((step) => (step.match(/-?[\d.]+/g) ?? []).slice(-2).map(Number))
}

/** Reads a number without the look of its format. */
const toNumber = (text: string) => Number(text.replaceAll(',', ''))

/** Reads a chart in the element `host`. */
export function read(chart: Instance, host: string): Drawn {
  const { axes, series, stops, zoom } = chart.data()!
  const svg = document.querySelector(`${host} .sanguine>svg`)!
  const bars = stops.flatMap((stop) =>
    stop[4].flatMap((value) => {
      const bar = value[6] > 0 ? svg.children[value[6]] : undefined
      if (!bar) return []
      const { height, width, x, y } = (bar as SVGGraphicsElement).getBBox()
      return [[x, y, width, height]]
    }),
  )
  const lines = [...svg.querySelectorAll('path[fill="none"][stroke]')].flatMap(pointsOf)
  // A line with one point is a dot.
  const dots = [...svg.querySelectorAll('circle')].map((dot) =>
    ['cx', 'cy'].map((name) => Number(dot.getAttribute(name))),
  )
  const panel = document.querySelector(`${host} .sg-on .sg-panel`)
  const words = [...(panel?.querySelectorAll('header,b') ?? [])].map((part) => part.textContent)
  const names = axes.find(({ name }) => name === 'x')?.names
  const [, , , from, to] = zoom?.axes[0] ?? [0, 0, 0, 0, (names?.length ?? 1) - 1]
  // Recharts writes each series on a line, as in "x : 103".
  const values = words.slice(1).map((value, i) => `${series[i]?.[0]} : ${toNumber(value ?? '')}`)
  return {
    domains: axes.filter(({ name }) => name.startsWith('y')).map(({ domain }) => domain),
    range: [from, to],
    shapes: bars.length > 0 ? bars : [...lines, ...dots],
    tooltip: panel ? [words[0], ...values].join('\n') : '',
  }
}

/** Returns the recorded shapes in the plot that have no shape within `limit` pixels. */
export function compare(drawn: Drawn, state: State, limit: number): readonly string[] {
  const { height, width, x, y } = state.plot
  const wanted = state.marks.flatMap(({ key, shapes }) =>
    shapes
      .filter(([, left = 0, top = 0]) => {
        const isLevel = left >= x - limit && left <= x + width + limit
        return isLevel && top >= y - limit && top <= y + height + limit
      })
      .map(([row, ...numbers]) => ({ key, numbers, row })),
  )
  const missed = wanted.filter(
    ({ numbers }) =>
      !drawn.shapes.some((shape) =>
        numbers.every((number, i) => Math.abs(number - (shape[i] ?? Number.NaN)) <= limit),
      ),
  )
  const bars = wanted.filter(({ numbers }) => numbers.length > 2).length
  const extra = bars > 0 && bars !== drawn.shapes.length
  return [
    ...missed.map(({ key, numbers, row }) => `${key} of row ${row} at ${numbers}`),
    ...(extra ? [`${drawn.shapes.length} bars for ${bars}`] : []),
  ]
}

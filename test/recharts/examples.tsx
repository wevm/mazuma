// The examples of Recharts whose code reads the pointer. An application writes them in this way.

import * as React from 'react'
import type { Chart as Format, Mark } from '@wevm/sanguine'
import { Area, Chart, Line, useActive, useScale, usePlot } from '@wevm/sanguine/react'

type Point = readonly [x: number, y: number]

/** Turns the marks of a chart into components. */
const toMarks = (marks: readonly Mark[]) =>
  marks.map(({ type, ...mark }, i) => {
    const Component = (type === 'area' ? Area : Line) as (props: object) => null
    return <Component key={i} {...mark} />
  })

/** Follows the pointer, or each finger. */
function usePoints() {
  const [points, setPoints] = React.useState<readonly Point[]>([])
  const follow = ({ points }: { readonly points: readonly Point[] }) => setPoints(points)
  const leave = () => setPoints([])
  const on = { mouseleave: leave, mousemove: follow, touchend: leave, touchmove: follow }
  return [points, on] as const
}

function Layer(props: { readonly chart: Format; readonly children: React.ReactNode }) {
  const { height, width } = props.chart
  return (
    <svg height={height} style={{ inset: 0, position: 'absolute' }} width={width}>
      {props.children}
    </svg>
  )
}

/** Writes the place of the pointer in pixels. */
export function Pixels({ chart }: { readonly chart: Format }) {
  const { marks, ...options } = chart
  const [points, on] = usePoints()
  const { height = 0, width = 0 } = chart
  return (
    <Chart {...options} on={on}>
      {toMarks(marks)}
      <Layer chart={chart}>
        {points.map(([x, y], i) => (
          <g className="cross" key={i}>
            <text x={x + 5} y={0}>{`x: ${x}`}</text>
            <text x={width} y={y + 5}>{`y: ${y}`}</text>
            <path d={`M${x},0v${height}M0,${y}h${width}`} />
          </g>
        ))}
      </Layer>
    </Chart>
  )
}

/** Draws two lines through the value that is nearest to the pointer. */
function Lines({ at: [x, y], to }: { readonly at: Point; readonly to: 'data' | 'ticks' }) {
  const plot = usePlot()
  const [level, upright] = [useScale('x'), useScale('y')]
  const [name, value] = [level?.snap(x, to), upright?.snap(y, to)]
  if (name === undefined || value === undefined) return null
  const [left, top] = [level!.px(name)!, upright!.px(value)!]
  const [right, low] = [plot.x + plot.width, plot.y + plot.height]
  return (
    <g className="cross">
      <line x1={left} x2={left} y1={low} y2={plot.y} />
      <line x1={plot.x} x2={right} y1={top} y2={top} />
      <text x={left} y={plot.y - 5}>{name}</text>
      <text x={right + 5} y={top}>{value}</text>
    </g>
  )
}

/** Moves a crosshair from value to value, or from tick to tick. */
export function Snaps(props: { readonly chart: Format; readonly to: 'data' | 'ticks' }) {
  const { chart, to } = props
  const { marks, ...options } = chart
  const [points, on] = usePoints()
  return (
    <Chart {...options} on={on}>
      {toMarks(marks)}
      <Layer chart={chart}>
        {points.map((at, i) => (
          <Lines at={at} key={i} to={to} />
        ))}
      </Layer>
    </Chart>
  )
}

/** Writes each active value beside its place. */
function Values() {
  const active = useActive()
  return active?.items.map(({ value, x, y }, i) => (
    <text key={i} x={x + 10} y={y + 5}>
      {value}
    </text>
  ))
}

export function Labels({ chart }: { readonly chart: Format }) {
  const { marks, ...options } = chart
  return (
    <Chart {...options}>
      {toMarks(marks)}
      <Layer chart={chart}>
        <Values />
      </Layer>
    </Chart>
  )
}

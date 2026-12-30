// Marks that an application paints: a style for each bar, and an element for each dot.

import * as React from 'react'
import { Bar, Chart, Dot } from '@wevm/sanguine/react'

const data = [
  { goal: 45000, month: 'Jan', revenue: 41200 },
  { goal: 46000, month: 'Feb', revenue: 38900 },
  { goal: 47000, month: 'Mar', revenue: 52300 },
  { goal: 48000, month: 'Apr', revenue: 49800 },
]

/** A component with its own state, inside the picture. */
function Flag(props: { readonly month: string; readonly x: number; readonly y: number }) {
  const { month, x, y } = props
  const [count, setCount] = React.useState(0)
  return (
    <g className="flag" onClick={() => setCount(count + 1)} strokeWidth={2}>
      <path d={`M${x} ${y}v-16h12l-3 4 3 4h-12`} stroke="currentColor" />
      <title>{`Goal & limit of ${month}: ${count}`}</title>
    </g>
  )
}

export function Custom() {
  const [picked, setPicked] = React.useState('')
  const [rows, setRows] = React.useState(data)
  return (
    <>
      <Chart data={rows} onClick={(active) => setPicked(active.title)} title="Goals">
        <Bar
          style={(bar) => ({
            fill: (bar.value ?? 0) > 45000 ? ['#30A46C', '#3DD68C'] : undefined,
            opacity: picked && bar.datum?.['month'] !== picked ? 0.25 : 1,
          })}
          x="month"
          y="revenue"
        />
        <Dot
          shape={(dot) => <Flag month={String(dot.datum?.['month'])} x={dot.x} y={dot.y} />}
          x="month"
          y="goal"
        />
      </Chart>
      <button onClick={() => setRows(rows.slice(1))} type="button">
        Remove
      </button>
    </>
  )
}

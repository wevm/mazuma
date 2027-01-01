// Marks that an application paints: a color for each bar, and an element for
// each point.
import { Bar, Chart, Line, Shaped, Styled } from '@wevm/sanguine/react'
import * as React from 'react'

const data = [
  { goal: 45000, month: 'Jan', revenue: 41200 },
  { goal: 46000, month: 'Feb', revenue: 38900 },
  { goal: 47000, month: 'Mar', revenue: 52300 },
  { goal: 48000, month: 'Apr', revenue: 49800 },
]

/** A component with its own state, inside the picture. */
function Flag(props: {
  readonly month: string
  readonly x: number
  readonly y: number
}) {
  const { month, x, y } = props
  const [count, setCount] = React.useState(0)
  return (
    <g
      className="flag"
      onClick={() => setCount(count + 1)}
      pointerEvents="auto"
      strokeWidth={2}
    >
      <path d={`M${x} ${y}v-16h12l-3 4 3 4h-12`} stroke="currentColor" />
      <title>{`Goal & limit of ${month}: ${count}`}</title>
    </g>
  )
}

export function Goals() {
  const [picked, setPicked] = React.useState('')
  const [rows, setRows] = React.useState(data)
  return (
    <>
      <Chart data={rows} title="Goals">
        <Styled
          by={({ datum, value }) => ({
            fill: value! > 45000 ? ['#30a46c', '#3dd68c'] : undefined,
            opacity: picked && datum?.['month'] !== picked ? 0.25 : 1,
          })}
        >
          <Bar x="month" y="revenue" />
        </Styled>
        <Shaped
          by={({ datum, x, y }) =>
            datum && <Flag month={String(datum['month'])} x={x} y={y} />
          }
        >
          <Line points x="month" y="goal" />
        </Shaped>
      </Chart>
      <button onClick={() => setPicked('Jan')} type="button">
        Pick
      </button>
      <button onClick={() => setRows(rows.slice(1))} type="button">
        Remove
      </button>
    </>
  )
}

// A chart as an application writes it. The server and the browser render the same component.

import * as React from 'react'
import { Bar, Chart, Rule, Tooltip, useActive, usePlot, useScale } from '@wevm/sanguine/react'

export type Row = { readonly month: string; readonly revenue: number }

const first: readonly Row[] = [
  { month: 'Jan', revenue: 41200 },
  { month: 'Feb', revenue: 38900 },
  { month: 'Mar', revenue: 52300 },
  { month: 'Apr', revenue: 49800 },
]

/** Reads the scales and the active position, and draws on top of the chart. */
function Marker() {
  const active = useActive()
  const plot = usePlot()
  const x = useScale('x')
  const y = useScale('y')
  const item = active?.item
  if (!item) return <output id="marker">No month</output>
  const left = x?.px(active.title) ?? 0
  const top = y?.px(item.value) ?? 0
  return (
    <output id="marker" style={{ left, position: 'absolute', top }}>
      {active.title} {y?.invert(top)} {Math.round(plot.width)}
    </output>
  )
}

export function Revenue() {
  const [data, setData] = React.useState(first)
  const [clicked, setClicked] = React.useState('')
  return (
    <>
      <Chart
        axes={{ y: { format: '$' } }}
        data={data}
        onClick={(active) => setClicked(active.title)}
        title="Revenue"
      >
        <Bar x="month" y="revenue" />
        <Rule label="Goal" y={50000} />
        <Tooltip />
        <Marker />
      </Chart>
      <button onClick={() => setData([...data, { month: 'May', revenue: 61200 }])} type="button">
        Add May
      </button>
      <p id="clicked">{clicked}</p>
    </>
  )
}

// A chart as an application writes it. The server and the browser render the
// same component.
import { Format, Label } from '@wevm/sanguine'
import {
  Bar,
  Chart,
  Rule,
  Tooltip,
  useActive,
  usePlot,
  useScale,
  useSeries,
} from '@wevm/sanguine/react'
import * as React from 'react'

const first = [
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
  if (!active) return <output id="marker">No month</output>
  const left = x?.px(active.title) ?? 0
  const top = y?.px(active.item.value) ?? 0
  return (
    <output id="marker" style={{ left, position: 'absolute', top }}>
      {active.title} {Math.round(Number(y?.invert(top)))} {x?.invert(left)}{' '}
      {Math.round(plot.width)}
    </output>
  )
}

/** Names the series outside the picture. */
function Names() {
  return useSeries().map(({ color, name }) => (
    <b className="name" key={name} style={{ color }}>
      {name}
    </b>
  ))
}

export function Revenue() {
  const [data, setData] = React.useState(first)
  const [count, setCount] = React.useState(0)
  const [hasTooltip, setHasTooltip] = React.useState(true)
  return (
    <>
      <Chart
        axes={{ y: { format: Format.number('$') } }}
        data={data}
        title="Revenue"
      >
        <Bar x="month" y="revenue" />
        <Rule label={Label.note('Goal')} y={50000} />
        {hasTooltip && <Tooltip />}
        <Marker />
        <Names />
      </Chart>
      <button
        onClick={() => setData([...data, { month: 'May', revenue: 61200 }])}
        type="button"
      >
        Add May
      </button>
      <button onClick={() => setCount(count + 1)} type="button">
        Draw again
      </button>
      <button onClick={() => setHasTooltip(!hasTooltip)} type="button">
        Tooltip
      </button>
      <p id="count">{count}</p>
    </>
  )
}

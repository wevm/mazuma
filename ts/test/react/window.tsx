// A chart whose range lies in the state of an application, and a part that reads it.

import * as React from 'react'
import { type Range, type Zoomed } from '@wevm/sanguine'
import { Bar, Chart, useZoom } from '@wevm/sanguine/react'

const weeks = Array.from({ length: 20 }, (_, i) => ({
  orders: 10 + ((i * 7) % 20),
  week: `W${i + 1}`,
}))

/** Writes the visible weeks on the chart. */
function Weeks() {
  const [zoomed, zoom] = useZoom()
  const words = zoomed?.x?.map((at) => weeks[Math.round(at)]?.week).join(' to ')
  return (
    <button
      id="weeks"
      onClick={() => zoom(['W2', 'W5'])}
      style={{ pointerEvents: 'auto' }}
      type="button"
    >
      {words}
    </button>
  )
}

export function Window(props: { readonly onZoom: (zoomed: Zoomed) => void }) {
  const [range, setRange] = React.useState<Range | undefined>(['W3', 'W12'])
  const [count, setCount] = React.useState(0)
  return (
    <>
      <button id="last" onClick={() => setRange([15, 19])} type="button">
        Last weeks
      </button>
      <button id="again" onClick={() => setCount(count + 1)} type="button">
        Draw again
      </button>
      <Chart
        data={weeks}
        height={280}
        onZoom={(zoomed) => {
          props.onZoom(zoomed)
          setRange(zoomed.x)
        }}
        title={`Orders ${count}`}
        zoom={{ brush: true, range }}
      >
        <Bar x="week" y="orders" />
        <Weeks />
      </Chart>
    </>
  )
}

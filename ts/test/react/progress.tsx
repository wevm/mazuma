// Bars that an application draws, with the progress of their motion.

import * as React from 'react'
import type { Drawn, Moving } from '@wevm/sanguine'
import { Bar, Chart } from '@wevm/sanguine/react'

const first = [
  { month: 'Jan', sales: 40 },
  { month: 'Feb', sales: 80 },
  { month: 'Mar', sales: 60 },
]

/** Draws a bar that fades in while it grows. */
function Column({ height, motion, width, x, y }: Drawn<'bar'>) {
  const opacity = motion?.isEntry ? motion.progress : 1
  return <rect className="column" {...{ height, opacity, width, x, y }} />
}

export declare namespace Progress {
  type Props = { readonly onMotion: (moving: Moving) => void }
}

export function Progress({ onMotion }: Progress.Props) {
  const [rows, setRows] = React.useState(first)
  return (
    <>
      <Chart data={rows} motion={{ key: 'month', update: 0.2 }} onMotion={onMotion}>
        <Bar shape={(bar) => <Column {...bar} />} x="month" y="sales" />
      </Chart>
      <button onClick={() => setRows(rows.slice(1))} type="button">
        Remove
      </button>
    </>
  )
}

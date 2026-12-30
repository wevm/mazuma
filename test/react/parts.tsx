// Charts without straight axes: a ring that an application paints, and a tree that opens.

import * as React from 'react'
import { Arc, Chart, Flow, Funnel, Tooltip, Tree, useActive } from '@wevm/sanguine/react'

const fees = [
  { fees: 50, way: 'Card' },
  { fees: 30, way: 'Bank' },
  { fees: 20, way: 'Cash' },
]
const modules = {
  children: [
    { children: [{ name: 'dom', value: 30 }, { name: 'core', value: 20 }], name: 'react' },
    { name: 'app', value: 40 },
  ],
  name: 'bundle',
}
const links = [
  { source: 'Card', target: 'Paid', value: 50 },
  { source: 'Card', target: 'Lost', value: 5 },
]

/** Writes the active slice beside the chart. */
function Slice() {
  return <output id="slice">{useActive()?.title ?? 'No slice'}</output>
}

export function Parts() {
  const [picked, setPicked] = React.useState('')
  return (
    <>
      <Chart data={fees} id="fees" onClick={(active) => setPicked(active.title)} title="Fees">
        <Arc
          inner={0.6}
          style={(slice) => ({ opacity: picked && slice.datum?.['way'] !== picked ? 0.25 : 1 })}
          value="fees"
        />
        <Tooltip />
        <Slice />
      </Chart>
      <Chart data={modules} id="modules" title="Modules">
        <Tree drill />
        <Tooltip />
      </Chart>
      <Chart data={fees} id="stages" title="Stages">
        <Funnel
          shape={(stage) => {
            const isLast = stage.datum?.['way'] === 'Cash'
            return isLast ? <circle className="own" cx={stage.x} cy={stage.y} r="8" /> : null
          }}
          value="fees"
        />
      </Chart>
      <Chart data={links} id="links" title="Links">
        <Flow />
      </Chart>
    </>
  )
}

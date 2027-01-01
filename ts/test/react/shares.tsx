// Charts without straight axes as an application writes them: a ring, a radar,
// and a treemap.
import { Axes, Label, Mode } from '@wevm/sanguine'
import {
  Arc,
  Chart,
  Keys,
  Middle,
  Motion,
  Panel,
  PolarLine,
  Treemap,
  useActive,
} from '@wevm/sanguine/react'

const methods = [
  { method: 'Card', share: 62 },
  { method: 'Bank', share: 25 },
  { method: 'Cash', share: 13 },
]
const files = {
  children: [
    { name: 'dom', value: 130 },
    { name: 'router', value: 60 },
  ],
  name: 'app',
}

/** Writes the active part beside the picture. */
function Title() {
  return <output id="part">{useActive()?.title ?? 'No part'}</output>
}

export function Shares() {
  return (
    <>
      <Chart data={methods} height={280}>
        <Arc inner={0.6} label={Label.arc()} names="method" value="share" />
        <Middle text="62%" />
        <Panel mode={Mode.around} />
        <Keys />
        <Motion />
        <Title />
      </Chart>
      <Chart axes={Axes.polar()} data={methods}>
        <PolarLine x="method" y="share" />
      </Chart>
      <Chart height={200}>
        <Treemap data={files} label={Label.treemap()} />
      </Chart>
    </>
  )
}

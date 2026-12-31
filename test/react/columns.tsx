// Narrow bars that open below the pointer, as in an example of Recharts.

import * as React from 'react'
import type { Chart as Format, Drawn } from '@wevm/sanguine'
import { Bar, Chart } from '@wevm/sanguine/react'

/** Keeps its element while the pointer moves, so CSS moves it from one width to the other. */
function Column(props: Drawn<'bar'> & { readonly isActive: boolean }) {
  const { height, isActive, width, x, y } = props
  const style = {
    transform: isActive ? undefined : 'scaleX(20%)',
    transformOrigin: `${x}px center`,
    // The chart moves the height by itself, so the style must not name it.
    transition: 'transform 0.2s ease-out',
  }
  return <rect className="column" {...{ height, style, width, x, y }} />
}

export declare namespace Columns {
  type Props = { readonly chart: Format }
}

export function Columns({ chart }: Columns.Props) {
  const { marks, tooltip: _, ...options } = chart
  const [active, setActive] = React.useState<number>()
  const [bar] = marks
  if (bar?.type !== 'bar') return null
  return (
    <Chart
      {...options}
      motion={{ curve: 'ease', enter: 0.4 }}
      onHover={(position) => setActive(position?.item.row)}
    >
      <Bar
        {...(bar as object)}
        shape={(drawn) => <Column {...drawn} isActive={drawn.row === active} />}
      />
    </Chart>
  )
}

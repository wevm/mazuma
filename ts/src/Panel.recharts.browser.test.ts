import { Chart, Events } from '@wevm/sanguine'
import { expect, test } from 'vite-plus/test'
import { commands } from 'vite-plus/test/browser'
import * as Reader from '../test/browser/reader.js'
import { open } from '../test/file.js'
import * as Hovers from '../test/recharts/hovers.js'

test.for(Hovers.names)(
  'a pointer on %s finds the values of Recharts',
  async (name) => {
    // The marks of a chart file enter, and a pointer finds them at rest.
    await commands.setMedia({ reducedMotion: 'reduce' })
    const all = Hovers.read(name).map((item) => ({
      ...item,
      chart: open(item.chart),
    }))
    const missed: string[] = []
    for (const { chart, hovers, width } of all) {
      const host = Reader.addElement()
      // Firefox and WebKit round the place of a pointer, so the chart has its
      // own size.
      host.style.width = `${width}px`
      const reader = Events.create()
      const view = Chart.mount(host, {
        ...chart,
        parts: [...chart.parts!, reader],
      })
      const root = host.firstElementChild!
      const { left, top } = root.getBoundingClientRect()
      for (const hover of hovers) {
        const place = { clientX: left + hover.x, clientY: top + hover.y }
        root.dispatchEvent(new PointerEvent('pointermove', place))
        const active = reader.active()
        const items = active?.items.map((item) => ({
          ...item,
          series: item.series ?? -1,
        }))
        const words = Hovers.compare(
          hover,
          active ? ({ ...active, items } as never) : null,
        )
        if (words[0]) missed.push(`${hover.x},${hover.y}: ${words.join()}`)
      }
      view.destroy()
      host.remove()
    }
    expect(missed).toEqual([])
  },
)

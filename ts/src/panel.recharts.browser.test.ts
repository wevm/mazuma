import { expect, test } from 'vitest'
import { commands } from 'vitest/browser'
import * as Reader from '../../test/browser/reader.js'
import * as Hovers from '../../test/recharts/hovers.js'
import { events, mount } from '../../test/typescript.js'
import { open } from '../../test/typescript_file.js'

test.for(Hovers.names)('a pointer on %s finds the values of Recharts', async (name, context) => {
  // The marks of a chart file enter, and a pointer finds them at rest.
  await commands.setMedia({ reducedMotion: 'reduce' })
  const all = Hovers.read(name).map((item) => ({ ...item, chart: open(item.chart) }))
  if (all.some(({ chart }) => !chart)) return context.skip()
  const missed: string[] = []
  for (const { chart, hovers, width } of all) {
    const host = Reader.addElement()
    // Firefox and WebKit round the place of a pointer, so the chart has its own size.
    host.style.width = `${width}px`
    const reader = events()
    const view = mount(host, { ...chart!, parts: [...chart!.parts!, reader] })
    const root = host.firstElementChild!
    const { left, top } = root.getBoundingClientRect()
    for (const hover of hovers) {
      const place = { clientX: left + hover.x, clientY: top + hover.y }
      root.dispatchEvent(new PointerEvent('pointermove', place))
      const active = reader.active()
      const items = active?.items.map((item) => ({ ...item, series: item.series ?? -1 }))
      const words = Hovers.compare(hover, active ? ({ ...active, items } as never) : null)
      if (words[0]) missed.push(`${hover.x},${hover.y}: ${words.join()}`)
    }
    view.destroy()
    host.remove()
  }
  expect(missed).toEqual([])
})

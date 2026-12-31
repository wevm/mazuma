import { mount } from '@wevm/sanguine'
import { expect, test } from 'vitest'
import * as Reader from '../../../../test/browser/reader.js'
import * as Hovers from '../../../../test/recharts/hovers.js'

// The number of places where the tooltip lacks a value of the one of Recharts.
const known: Readonly<Record<string, number>> = {
  // The tooltip shows the distance between the two ends of a range.
  RadarChart__RangeRadarChartCustomAnimation: 6,
  // Two dots overlap below one of the places. Recharts takes the top one, and Sanguine the nearest.
  ScatterChart__ScatterChartPerformance: 1,
  // Each line has an x axis of its own, and the tooltip shows the values of one axis.
  XAxis__MultiXAxisExample: 7,
}

test.each(Hovers.names)('a pointer on %s finds the values of Recharts', async (name) => {
  const missed: string[] = []
  for (const { chart, hovers, width } of Hovers.read(name)) {
    const host = Reader.addElement()
    // Firefox and WebKit round the place of a pointer, so the chart has its own size.
    host.style.width = `${width}px`
    const instance = mount(host, chart, { motion: false })
    Reader.onClose(instance.destroy)
    await instance.ready
    const root = host.querySelector('.sanguine')!
    const { left, top } = root.getBoundingClientRect()
    for (const hover of hovers) {
      const place = { clientX: left + hover.x, clientY: top + hover.y }
      root.dispatchEvent(new PointerEvent('pointermove', place))
      // A chart with single marks loads a module before its first answer.
      await expect.poll(instance.active).not.toBeNull()
      const words = Hovers.compare(hover, instance.active())
      if (words.length > 0) missed.push(`${hover.x},${hover.y}: ${words.join()}`)
    }
    host.remove()
  }
  expect(missed, missed.join(' · ')).toHaveLength(known[name] ?? 0)
})

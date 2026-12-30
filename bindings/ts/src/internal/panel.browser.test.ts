import { mount } from '@wevm/sanguine'
import { expect, test } from 'vitest'
import { commands } from 'vitest/browser'
import * as Charts from '../../../../test/browser/charts.js'
import * as Panel from '../../../../test/browser/panel.js'
import * as Reader from '../../../../test/browser/reader.js'

const cases = [...Charts.spots, ...Charts.names].flatMap((name) =>
  [240, 342, 640].map((width) => ({ name, width })),
)

test.for(cases)('the panel lies beside each mark of a $name of $width pixels', async (item) => {
  const { name, width } = item
  await commands.setMedia({ reducedMotion: 'reduce' })
  const element = Reader.addElement()
  element.style.width = `${width}px`
  const chart = mount(element, { ...Charts.read(name), tooltip: true, width: undefined })
  Reader.onClose(chart.destroy)
  await chart.ready

  const { stops } = chart.data()!
  for (const [at, stop] of stops.entries()) {
    chart.select(at)
    await expect.poll(() => chart.active()?.index).toBe(at)
    const { covered, hasRoom, outside } = Panel.measure(stop)
    expect(outside, `${stop[2]} has its panel outside of the card`).toBeLessThan(0.51)
    if (hasRoom) expect(covered, `the panel covers a part of ${stop[2]}`).toBe(0)
  }
})

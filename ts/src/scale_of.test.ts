import * as Core from '@wevm/sanguine'
import { expect, test } from 'vitest'
import * as Charts from '../../test/charts.js'
import { bar, fromJson, layout, line, linear, scaleOf } from '../../test/typescript.js'

/** The core writes two decimals, so each pixel can differ by half of the last one. */
const isNear = (own: number, core: number, limit = 0.0051) =>
  expect(Math.abs(own - core)).toBeLessThan(limit)

// These charts have every kind of axis of this version: names, numbers, dates, and turned ones.
const names = ['monthly', 'daily', 'level', 'lines', 'two-axes', 'time', 'turned', 'vertical-line']
test.for(Charts.pick(names))('the axes of $name turn values into the pixels of the core', (item) => {
  const file = Charts.read(item)
  const other = Core.layout(file)
  const scene = layout(fromJson(file))
  const { height, width, x, y } = other.plot
  for (const [i, end] of [x, y, width, height].entries()) isNear(scene.plot[i]!, end)
  for (const axis of other.axes) {
    const own = scaleOf(scene, axis.name)!
    const core = Core.Scale.create(axis)
    expect(own.ticks, axis.name).toEqual(core.ticks)
    for (const [i, end] of core.range.entries()) isNear(own.range[i]!, end)
    for (const value of core.ticks) {
      const px = own.px(value)!
      isNear(px, core.px(value)!, 0.02)
      const back = own.invert(px)
      if (typeof value === 'string') expect(back).toBe(value)
      else expect(Math.abs((back as number) - value)).toBeLessThan(Math.abs(value) * 1e-9 + 1e-9)
      expect(own.snap(px + 1, 'ticks')).toBe(value)
    }
  }
})

test('a scale finds the values of the data, and refuses an unknown name', () => {
  const data = [{ month: 'Jan', sales: 4 }, { month: 'Feb', sales: 9 }]
  const scene = layout({ data, marks: [bar({ x: 'month', y: 'sales' })], width: 400 })
  const [x, y] = [scaleOf(scene, 'x')!, scaleOf(scene, 'y')!]
  expect(x.px('Mar')).toBeUndefined()
  expect(x.snap(1e3)).toBe('Feb')
  expect([x.invert(-1e3), x.invert(1e3)]).toEqual(['Jan', 'Feb'])
  expect(y.snap(y.px(7)!)).toBe(9)
  expect(scaleOf(scene, 'y2')).toBeUndefined()

  const days = [{ at: 1, sales: 4 }]
  const scale = { axes: { x: { scale: linear } }, marks: [line({ x: 'at', y: 'sales' })] }
  expect(scaleOf(layout({ ...scale, data: days }), 'x')!.snap(9)).toBe(1)
  expect(scaleOf(layout({ ...scale, data: [] }), 'x')!.snap(9)).toBeUndefined()
})

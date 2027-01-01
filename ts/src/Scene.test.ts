import { Bar, Chart, ChartFile, Line, Scale, Scene } from '@wevm/sanguine'
import { expect, test } from 'vite-plus/test'
import * as Charts from '../test/charts.js'
import * as Oracle from '../test/oracle.js'

/**
 * The core writes two decimals, so each pixel can differ by half of the last
 * one.
 */
const isNear = (own: number, core: number, limit = 0.0051) =>
  expect(Math.abs(own - core)).toBeLessThan(limit)

// These charts have every kind of axis of this version: names, numbers, dates,
// and turned ones.
const names = [
  'monthly',
  'daily',
  'level',
  'lines',
  'two-axes',
  'time',
  'turned',
  'vertical-line',
]
/**
 * Turns a value of an axis of the core into a pixel. These axes are straight.
 */
function toPixel(
  { domain, names, range, type }: Oracle.Scene['axes'][number],
  value: unknown,
) {
  const at =
    type === 'category' ? names!.indexOf(value as string) : (value as number)
  return (
    range[0] +
    ((at - domain[0]) / (domain[1] - domain[0])) * (range[1] - range[0])
  )
}

test.for(Charts.pick(names))(
  'the axes of $name have the pixels of the core',
  (item) => {
    const file = Charts.read(item)
    const other = Oracle.scene(file)
    const scene = Chart.layout(ChartFile.parse(file))
    const { height, width, x, y } = other.plot
    for (const [i, end] of [x, y, width, height].entries())
      isNear(scene.plot[i]!, end)
    for (const axis of other.axes) {
      const own = Scene.scaleOf(scene, axis.name)!
      const { range, type } = axis
      const ticks =
        type === 'category'
          ? axis.ticks.map((at) => axis.names![at]!)
          : axis.ticks
      expect(own.ticks, axis.name).toEqual(ticks)
      for (const [i, end] of range.entries()) isNear(own.range[i]!, end)
      for (const value of ticks) {
        const px = own.px(value)!
        isNear(px, toPixel(axis, value), 0.02)
        const back = own.invert(px)
        if (typeof value === 'string') expect(back).toBe(value)
        else
          expect(Math.abs((back as number) - value)).toBeLessThan(
            Math.abs(value) * 1e-9 + 1e-9,
          )
        expect(own.snap(px + 1, 'ticks')).toBe(value)
      }
    }
  },
)

test('a scale finds the values of the data, and refuses an unknown name', () => {
  const data = [
    { month: 'Jan', sales: 4 },
    { month: 'Feb', sales: 9 },
  ]
  const scene = Chart.layout({
    data,
    marks: [Bar.create({ x: 'month', y: 'sales' })],
    width: 400,
  })
  const [x, y] = [Scene.scaleOf(scene, 'x')!, Scene.scaleOf(scene, 'y')!]
  expect(x.px('Mar')).toBeUndefined()
  expect(x.snap(1e3)).toBe('Feb')
  expect([x.invert(-1e3), x.invert(1e3)]).toEqual(['Jan', 'Feb'])
  expect(y.snap(y.px(7)!)).toBe(9)
  expect(Scene.scaleOf(scene, 'y2')).toBeUndefined()

  const days = [{ at: 1, sales: 4 }]
  const scale = {
    axes: { x: { scale: Scale.linear } },
    marks: [Line.create({ x: 'at', y: 'sales' })],
  }
  expect(
    Scene.scaleOf(Chart.layout({ ...scale, data: days }), 'x')!.snap(9),
  ).toBe(1)
  expect(
    Scene.scaleOf(Chart.layout({ ...scale, data: [] }), 'x')!.snap(9),
  ).toBeUndefined()
})

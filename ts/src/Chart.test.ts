import { Axes, Chart } from '@wevm/sanguine'
import { describe, expect, test } from 'vite-plus/test'

describe('layout', () => {
  test('a chart without marks has a name for a screen reader', () => {
    const chart = { axes: Axes.create(), data: [], marks: [] }
    const titles = [chart, { ...chart, title: 'Revenue' }].map(
      (own) => Chart.layout(own).title,
    )
    expect(titles).toEqual([
      'Chart without data',
      'Revenue, chart without data',
    ])
  })

  test('a chart without marks and without axes is an empty card', () => {
    const { height, shapes, title } = Chart.layout({
      data: [],
      marks: [],
      width: 400,
    })
    expect({ height, shapes, title }).toEqual({
      height: 240,
      shapes: [
        [
          'rect',
          {
            fill: ['#ffffff', '#1c1c1e'],
            height: 240,
            rx: 0,
            width: 400,
            x: 0,
            y: 0,
          },
        ],
      ],
      title: 'Chart without data',
    })
  })
})

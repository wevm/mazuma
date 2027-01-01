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
})

import { Chart, Flow } from '@wevm/sanguine'
import { expect, test } from 'vite-plus/test'

test('links in a circle have no order, and the error names one of their nodes', () => {
  const data = [
    { source: 'a', target: 'b', value: 1 },
    { source: 'b', target: 'c', value: 1 },
    { source: 'c', target: 'b', value: 1 },
  ]
  const draw = () => Chart.toSvg({ data: [], marks: [Flow.create({ data })] })
  expect(draw).toThrowErrorMatchingInlineSnapshot(
    `[Flow.CycleError: the flow goes in a circle through 'b']`,
  )
  expect(draw).toThrow(Flow.CycleError)
})

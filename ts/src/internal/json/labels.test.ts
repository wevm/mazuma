import { Chart, ChartFile } from '@wevm/sanguine'
import { expect, test } from 'vite-plus/test'

const data = [{ month: 'Jan', sales: 4 }]
const bar = { type: 'bar', x: 'month', y: 'sales' }
const text = { type: 'text', x: 'month', y: 'sales' }

test.for([
  ['label', { ...bar, label: 4 }, 'expected true, text, or an object'],
  [
    'label.position',
    { ...bar, label: { position: 'middle' } },
    'a place such as top',
  ],
  [
    'label.position',
    { ...bar, label: { position: [1] } },
    'expected two numbers',
  ],
  [
    'label.anchor',
    { ...bar, label: { anchor: 'end' } },
    'needs a position in pixels',
  ],
  [
    'label.background.opacity',
    { ...bar, label: { background: { opacity: 2 } } },
    'from 0 to 1',
  ],
  ['label.rotate', { ...bar, label: { rotate: 400 } }, 'from -360 to 360'],
  ['label.color', { ...bar, label: { color: '#0088FF' } }, 'unknown key'],
  ['at', { ...text, at: 'best' }, 'expected each, first, last, max, or min'],
  ['opacity', { ...text, opacity: 0.5 }, 'unknown key'],
  ['fill', { ...text, fill: 'month' }, 'a color or a series, and no field'],
  ['fill', { ...text, fill: { pattern: 'dots' } }, 'one color'],
  ['max_width', { ...text, max_width: 0 }, 'from 1 to 4,096'],
] as const)('a mistake at %s names its place', ([path, mark, message]) => {
  expect(() => ChartFile.parse({ data, marks: [mark] })).toThrow(
    expect.objectContaining({
      message: expect.stringContaining(message),
      name: 'ChartFile.FileError',
      path: `marks[0].${path}`,
    }),
  )
})

test.for([
  ['{value', 'a brace opens and does not close'],
  ['{value:x}', 'expected a pattern such as'],
  ['{price}', "no column 'price', the data has: month, sales"],
] as const)('the first label of %s reports its mistake', ([label, message]) => {
  const chart = ChartFile.parse({
    data,
    marks: [{ ...bar, label: { text: label } }],
  })
  expect(() => Chart.toSvg(chart)).toThrow(`marks[0].label: ${message}`)
})

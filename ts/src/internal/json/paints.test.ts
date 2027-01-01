import { ChartFile } from '@wevm/sanguine'
import { expect, test } from 'vite-plus/test'

const data = [{ month: 'Jan', sales: 4 }]
const draw = (fill: object | string) =>
  ChartFile.parse({
    data,
    marks: [{ fill, type: 'bar', x: 'month', y: 'sales' }],
  })
const stops = [[0, '#0088FF'], [1]]

test.for([
  ['fill', '#0088FF', 'a color is an object'],
  ['fill.pattern', { gradient: { stops }, pattern: 'dots' }, 'and not both'],
  [
    'fill.gradient.space',
    { gradient: { space: 'card', stops } },
    'expected one of',
  ],
  [
    'fill.gradient.angle',
    { gradient: { angle: 400, stops } },
    'from -360 to 360',
  ],
  [
    'fill.gradient.angle',
    { gradient: { angle: 0, space: 'data', stops } },
    'no angle',
  ],
  ['fill.gradient.stops', { gradient: { stops: [[0]] } }, '2 to 32 stops'],
  [
    'fill.gradient.stops',
    { gradient: { stops: [[1], [0]] } },
    'the last one or after it',
  ],
  [
    'fill.gradient.stops[1]',
    { gradient: { stops: [[0], [2]] } },
    'the place of a stop',
  ],
  [
    'fill.gradient.stops[0]',
    { gradient: { stops: [[0, 'red'], [1]] } },
    'expected a stop',
  ],
  [
    'fill.gradient.stops[0]',
    { gradient: { stops: [[0, null, 2], [1]] } },
    'the opacity of a stop',
  ],
  [
    'fill.pattern.path',
    { pattern: { path: 'M0 0"/><script>' } },
    'the numbers of an SVG path',
  ],
  [
    'fill.pattern.size',
    { pattern: { path: 'M0 0H1', size: 1 } },
    'from 2 to 64',
  ],
] as const)('a mistake at %s names its place', ([path, fill, message]) => {
  expect(() => draw(fill)).toThrow(
    expect.objectContaining({
      message: expect.stringContaining(message),
      name: 'ChartFile.FileError',
      path: `marks[0].${path}`,
    }),
  )
})

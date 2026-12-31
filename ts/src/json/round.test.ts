import { expect, test } from 'vitest'
import { fromJson, render } from '../../../test/typescript.js'

const data = [{ fees: 4, method: 'Card' }, { fees: 2, method: 'Bank' }]
const arc = { type: 'arc', value: 'fees' }
const tree = { children: [{ name: 'dom', value: 3 }], name: 'app' }
const polar = { coordinates: { type: 'polar' } }
const bar = { type: 'bar', x: 'method', y: 'fees' }
const links = [{ source: 'a', target: 'b', value: 1 }]

test.for([
  ['marks[0].value', { data, marks: [{ type: 'arc' }] }, 'the name of a field'],
  ['marks[0].value', { data: [{ fees: -1 }], marks: [arc] }, 'row 1 is no number from 0 on'],
  ['marks[0].end', { data, marks: [{ ...arc, end: 90 }] }, '1 to 360 degrees'],
  [
    'marks[0].fill.gradient.space',
    { data, marks: [{ ...arc, fill: { gradient: { space: 'data', stops: [[0], [1]] } } }] },
    'needs straight axes',
  ],
  ['marks[0].inner', { data, marks: [{ ...arc, inner: 0.8, outer: 0.5 }] }, 'the inner radius'],
  ['marks[0].colour', { data, marks: [{ ...arc, colour: 1 }] }, 'unknown key'],
  ['marks[1].type', { data, marks: [arc, bar] }, 'expected one of: arc'],
  [
    'marks[0].label.position', { data, marks: [{ ...arc, label: { position: 'up' } }] },
    'expected one of',
  ],
  ['data', { data: tree, marks: [arc] }, 'expected a list of objects'],
  ['marks[0].root', { data: tree, marks: [{ root: [0], type: 'tree' }] }, 'no branch at'],
  [
    'data.children[0].value', { data: { children: [{ value: -1 }] }, marks: [{ type: 'tree' }] },
    '0 or more',
  ],
  ['data[0].target', { data: [{ source: 'a' }], marks: [{ type: 'flow' }] }, 'a node of the data'],
  [
    'data.links[0].target',
    {
      data: { links: [{ source: 0, target: 3 }], nodes: [{ name: 'a' }] },
      marks: [{ type: 'flow' }],
    },
    'a node of the data',
  ],
  ['coordinates.type', { coordinates: { type: 'round' }, data, marks: [bar] }, 'expected polar'],
  ['marks[0].type', { ...polar, data, marks: [arc] }, 'expected one of: area, bar, line'],
  [
    'marks[0].curve', { ...polar, data, marks: [{ ...bar, curve: 'step', type: 'line' }] },
    'straight lines',
  ],
] as const)('a mistake at %s names its place', ([path, chart, message]) => {
  expect(() => fromJson(chart)).toThrow(
    expect.objectContaining({ message: expect.stringContaining(message), name: 'FileError', path }),
  )
})

test('a flow that returns to a node names it', () => {
  const back = [...links, { source: 'b', target: 'a', value: 1 }]
  expect(() => render(fromJson({ data: back, marks: [{ type: 'flow' }] }))).toThrow("at 'a'")
})

test('a tree with more levels than the core draws is a mistake', () => {
  let deep: object = { value: 1 }
  for (let level = 0; level < 33; level++) deep = { children: [deep] }
  expect(() => fromJson({ data: deep, marks: [{ type: 'tree' }] })).toThrow('32 levels or fewer')
})

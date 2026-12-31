// Each test adds something from outside, with the types that the parts of the library use.

import { render as draw } from '@wevm/sanguine'
import { expect, test } from 'vitest'
import {
  bar, type Entry, type Frame, type Label, line, type Mark, render, type Scale, type Scene,
} from '../../test/typescript.js'

const data = [
  { month: 'Jan', sales: 4 },
  { month: 'Feb', sales: 9 },
  { month: 'Mar', sales: 6 },
]

test('a scale that bends its values draws the axis of the core', () => {
  const bend = (value: number) => Math.sign(value) * Math.sqrt(Math.abs(value))
  // The marks and the labels lie in the straight space of the scale.
  const root: Scale = {
    fit(track, scene) {
      const ticks = [4, 5, 6, 7, 8, 9]
      track.lo = bend(4)
      track.hi = bend(9)
      track.labels = ticks.map((value) => [`${value}`, bend(value)])
      for (const [, values, entries] of scene.sources)
        for (const entry of values === track ? entries : []) {
          entry.from = bend(entry.from)
          entry.to = bend(entry.to)
        }
    },
    name: (_, at) => `${at * at}`,
    read: (_, cell) => bend(cell as number),
  }
  const chart = {
    axes: { y: { scale: root } },
    data,
    marks: [line({ x: 'month', y: 'sales' })],
  }
  const axes = { y: { exponent: 0.5, type: 'power' as const } }
  const marks = [{ type: 'line' as const, x: 'month', y: 'sales' }]
  expect(render(chart)).toBe(draw({ axes, data, marks }))
})

test('a frame places marks without straight axes', () => {
  const frame: Frame = (scene) => {
    scene.height ??= scene.width
    scene.plot = [0, 0, scene.width, scene.height]
    return () => {}
  }
  const ring: Mark = (scene) => {
    scene.kind ??= 'Ring chart'
    scene.items = 'with 3 rings'
    return () => {
      const [, , width, height] = scene.plot
      const middle = { cx: width / 2, cy: height / 2 }
      for (const [i, { sales }] of data.entries())
        scene.shapes.push(['circle', { ...middle, r: sales * 10, fill: scene.theme.series[i]! }])
    }
  }
  const svg = render({ axes: { frame }, data, marks: [ring], width: 200 })
  expect(svg).toContain('<title>Ring chart with 3 rings</title>')
  expect(svg.match(/<circle cx="100" cy="100" r="(\d+)"/g)).toHaveLength(3)
  expect(svg).not.toContain('<text')
})

test.for([bar, line])('a label lies where a function puts it', (mark) => {
  const inside: Label = (scene, [, , entries]) => () => {
    for (const { box, value } of entries) {
      const [x, y] = box!
      scene.texts.push(['text', { x: x + 4, y: y + 12, 'font-size': 11 }, `${value}`])
    }
  }
  const marks = [mark({ label: inside, x: 'month', y: 'sales' })]
  const svg = render({ data, marks })
  const plain = render({ data, marks: [mark({ x: 'month', y: 'sales' })] })
  const found = [...svg.matchAll(/font-size="11">(\d)</g)]
  expect(found.map(([, text]) => text)).toEqual(['4', '9', '6'])
  // Such a label takes no space from the marks.
  expect(svg.match(/<path[^>]*>/g)).toEqual(plain.match(/<path[^>]*>/g))
})

test('a look draws the bars in another way', () => {
  const pin = {
    bars(scene: Scene, [base, values, entries]: Parameters<Label>[1]) {
      const [low, high] = values.range
      for (const entry of entries as readonly Entry[]) {
        const share = (entry.at - base.lo) / (base.hi - base.lo)
        const x = base.range[0] + (base.range[1] - base.range[0]) * share
        const y = low + (high - low) * ((entry.to - values.lo) / (values.hi - values.lo))
        entry.box = [x, y, 0, low - y]
        entry.shape = scene.shapes.push(['circle', { cx: x, cy: y, r: 5, fill: scene.theme.label }])
      }
    },
  }
  const marks = [bar({ look: pin as never, x: 'month', y: 'sales' })]
  const svg = render({ data, marks })
  expect(svg.match(/<circle/g)).toHaveLength(3)
  expect(svg).not.toContain('<path')
})

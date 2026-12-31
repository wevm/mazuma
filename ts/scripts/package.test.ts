import { expect, test } from 'vitest'
import * as Bytes from '../../test/bytes.js'

const data = "[{ month: 'Jan', revenue: 41200 }, { month: 'Feb', revenue: 38900 }]"
const bars = `data: ${data}, marks: [bar({ x: 'month', y: 'revenue' })]`
const lines = `axes: { x: { scale: time } }, data: ${data}`
const reader = 'cursor: ruleCursor(), keys: keys(), tooltip: tooltip()'

/** The modules that draw any chart. */
const core = [
  'internal/axis', 'internal/entries', 'internal/layout', 'internal/numbers',
  'internal/scene', 'internal/text', 'internal/track', 'internal/upright', 'internal/values',
  'marks/bar', 'scales/band', 'theme',
]
const onPage = [...core, 'internal/dom', 'mount']
const onTime = [
  'cursor', 'curve', 'internal/dates', 'internal/symbol', 'keys', 'scales/time', 'tooltip',
]

// A budget is the size of today with a small margin. Both are bytes with gzip, level 9. The goal is
// 5,120 bytes for a chart with a tooltip and with keys.
test.for([
  {
    budget: 4_460,
    code: `import { bar, render } from '#sanguine'
      globalThis.picture = render({ ${bars} })`,
    modules: [...core, 'internal/svg', 'render'],
    name: 'a bar chart as text',
  },
  {
    budget: 4_260,
    code: `import { bar, mount } from '#sanguine'
      mount(document.body, { ${bars} })`,
    modules: onPage,
    name: 'a bar chart on a page',
  },
  {
    budget: 5_120,
    code: `import { bar, keys, mount, tooltip } from '#sanguine'
      mount(document.body, { ${bars}, keys: keys(), tooltip: tooltip() })`,
    modules: [...onPage, 'keys', 'tooltip'],
    name: 'a bar chart with a tooltip and with keys',
  },
  {
    budget: 7_450,
    code: `import { keys, line, mount, ruleCursor, time, tooltip } from '#sanguine'
      const marks = [line({ x: 'month', y: 'revenue' })]
      mount(document.body, { ${lines}, marks, ${reader} })`,
    modules: [...onPage.filter((name) => name !== 'marks/bar'), ...onTime, 'marks/line'],
    name: 'a line over time with a tooltip and with keys',
  },
  {
    budget: 7_870,
    code: `import { bar, keys, line, mount, ruleCursor, time, tooltip } from '#sanguine'
      const marks = [bar({ x: 'month', y: 'revenue' }), line({ x: 'month', y: 'revenue' })]
      mount(document.body, { ${lines}, marks, ${reader} })`,
    modules: [...onPage, ...onTime, 'marks/line'],
    name: 'bars and a line over time with a tooltip and with keys',
  },
])('$name fits its budget, and holds no part that it does not import', (item) => {
  const { gzip, modules } = Bytes.measure(item.code)
  expect(modules).toEqual([...item.modules].sort())
  expect(gzip).toBeLessThanOrEqual(item.budget)
})

test('an import without a use adds no code', () => {
  const { code } = Bytes.measure("import * as Sanguine from '#sanguine'\nimport '#sanguine/json'")
  expect(code).toBe('')
})

test('the component for React adds no picture of the server to a browser', () => {
  const chart = `import { bar } from '#sanguine'
    import { Chart } from '#sanguine/react'
    globalThis.app = [Chart, bar]`
  const { gzip, modules } = Bytes.measure(chart, ['react', 'react/jsx-runtime'])
  expect(modules).not.toContain('internal/svg')
  expect(gzip).toBeLessThanOrEqual(4_600)
})

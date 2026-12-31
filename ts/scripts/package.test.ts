import { expect, test } from 'vitest'
import * as Bytes from '../../test/bytes.js'
import * as Sizes from '../../test/sizes.js'

test.for(Sizes.cases)('$name fits its budget, and has only the parts that it imports', (item) => {
  const { gzip, modules } = Bytes.measure(item.code)
  const without = item.modules.filter((name) => name.startsWith('-')).map((name) => name.slice(1))
  const base = Sizes.base.filter((name) => !without.includes(name))
  const more = item.modules.filter((name) => !name.startsWith('-'))
  expect(modules).toEqual([...base, ...more].sort())
  expect(gzip).toBeLessThanOrEqual(item.budget)
})

test('a picture as text has no code for a page', () => {
  const { gzip, modules } = Bytes.measure(`import { bar, render } from '#sanguine'
    const marks = [bar({ x: 'month', y: 'revenue' })]
    globalThis.picture = render({ data: [{ month: 'Jan', revenue: 41200 }], marks })`)
  const text = Sizes.base.filter((name) => name !== 'internal/dom' && name !== 'mount')
  expect(modules).toEqual([...text, 'internal/svg', 'render'].sort())
  expect(gzip).toBeLessThanOrEqual(4_680)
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
  expect(gzip).toBeLessThanOrEqual(5_780)
})

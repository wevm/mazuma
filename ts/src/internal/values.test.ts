import {
  Area,
  Axes,
  Bar,
  Chart,
  Dot,
  Label,
  Line,
  Rule,
  Stack,
} from '@wevm/sanguine'
import { expect, test } from 'vite-plus/test'

const data = [
  { month: 'Jan', sales: 4 },
  { month: 'Feb', sales: 7 },
]
const place = { x: 'month', y: 'sales' }
const upright = {
  area: Area.create({ ...place, label: Label.create() }),
  bar: Bar.create({ ...place, label: Label.create() }),
  dot: Dot.create({ ...place, label: Label.create() }),
  line: Line.create({ ...place, label: Label.create() }),
  rule: Rule.create({ label: Label.note('Goal'), y: 5 }),
  stack: Area.create({ ...place, stack: Stack.together }),
}

const outline = /viewBox="[\d.]+ ([\d.]+) [\d.]+ ([\d.]+)"><path d="([^"]+)"/g

// The first number is the end that the author fixes, and the other end comes
// from the data.
test.for([
  [8, null],
  [10, null],
  [null, 0],
  [null, -5],
] as const)(
  'a domain from %s to %s holds no value, and the plot is empty',
  (domain) => {
    for (const [name, mark] of Object.entries(upright)) {
      const marks = name === 'rule' ? [upright.bar, mark] : [mark]
      for (const options of [
        { y: { domain } },
        Axes.create({ y: { domain } }),
      ]) {
        const svg = Chart.toSvg({ axes: options, data, marks })
        expect(svg, name).not.toMatch(/NaN|Infinity/)
        expect(svg, name).toContain('>Jan</text>')
        expect(svg.match(/<circle|<line|>Goal</g), name).toBeNull()
        // A line and an area begin below the plot, and its edge cuts them.
        for (const [, top, height, d] of svg.matchAll(outline)) {
          const heights = d!
            .match(/[\d.-]+/g)!
            .map(Number)
            .filter((_, i) => i % 2)
          expect(Math.min(...heights), name).toBeGreaterThanOrEqual(
            Number(top) + Number(height),
          )
        }
        expect(svg.replaceAll(outline, ''), name).not.toContain('<path')
      }
    }
  },
)

test('level bars beside their domain leave the plot empty too', () => {
  const marks = [Bar.create({ x: 'sales', y: 'month' })]
  const svg = Chart.toSvg({
    axes: Axes.level({ x: { domain: [null, 0] } }),
    data,
    marks,
  })
  expect(svg).not.toMatch(/NaN|Infinity|<path/)
})

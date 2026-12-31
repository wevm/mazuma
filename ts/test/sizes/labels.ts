import { bundleOf, type Case } from '../sizes.js'

const words = [
  'internal/beside',
  'internal/extent',
  'internal/places',
  'keys',
  'label',
  'tooltip',
]
const bars = (options: string) => [
  `bar({ label: label(${options}), x: 'month', y: 'revenue' })`,
]

const points = [
  'curve',
  'internal/ends',
  'internal/lines',
  'internal/symbol',
  'marks/line',
]

export const cases: readonly Case[] = [
  {
    budget: 6_900,
    code: bundleOf({ imports: ['label'], marks: bars('') }),
    modules: words,
    name: 'bars with labels, a tooltip, and keys',
  },
  {
    budget: 7_880,
    code: bundleOf({
      imports: ['label', 'place'],
      marks: bars("{ place: place({ position: 'inside_top' }) }"),
    }),
    modules: [...words, 'internal/ink', 'internal/paint', 'place'],
    name: 'bars with labels inside, a tooltip, and keys',
  },
  {
    budget: 7_590,
    code: bundleOf({
      imports: ['label', 'template'],
      marks: bars("{ text: template('{name}: {value}') }"),
    }),
    modules: [...words, 'number', 'template'],
    name: 'bars with own words, a tooltip, and keys',
  },
  {
    budget: 8_350,
    code: bundleOf({
      imports: ['label'],
      marks: ["line({ label: label(), x: 'month', y: 'revenue' })"],
    }),
    modules: ['-marks/bar', ...points, ...words],
    name: 'a line with labels, a tooltip, and keys',
  },
]

import { bundleOf, type Case } from '../sizes.js'

const words = [
  'internal/beside',
  'internal/extent',
  'internal/places',
  'Keys',
  'internal/label',
  'Label',
  'Tooltip',
]
const bars = (options: string) => [
  `Bar.create({ label: Label.create(${options}), x: 'month', y: 'revenue' })`,
]

const points = [
  'Curve',
  'internal/path',
  'internal/ends',
  'internal/lines',
  'Marker',
  'internal/outline',
  'internal/marker',
  'Line',
]

export const cases: readonly Case[] = [
  {
    budget: 6_920,
    code: bundleOf({ marks: bars('') }),
    modules: words,
    name: 'bars with labels, a tooltip, and keys',
  },
  {
    budget: 7_900,
    code: bundleOf({
      marks: bars("{ place: Label.place({ position: 'inside_top' }) }"),
    }),
    modules: [...words, 'internal/ink', 'internal/paint', 'Label'],
    name: 'bars with labels inside, a tooltip, and keys',
  },
  {
    budget: 7_690,
    code: bundleOf({
      marks: bars("{ text: Label.template('{name}: {value}') }"),
    }),
    modules: [...words, 'Format', 'Label'],
    name: 'bars with own words, a tooltip, and keys',
  },
  {
    budget: 8_350,
    code: bundleOf({
      marks: [
        "Line.create({ label: Label.create(), x: 'month', y: 'revenue' })",
      ],
    }),
    modules: ['-Bar', ...points, ...words],
    name: 'a line with labels, a tooltip, and keys',
  },
]

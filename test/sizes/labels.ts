import { bundleOf, type Case } from '../sizes.js'

const words = [
  'internal/beside', 'internal/extent', 'internal/places', 'keys', 'label', 'tooltip',
]
const bars = (options: string) => [`bar({ label: label(${options}), x: 'month', y: 'revenue' })`]

export const cases: readonly Case[] = [
  {
    budget: 6_900,
    code: bundleOf({ imports: ['label'], marks: bars('') }),
    modules: words,
    name: 'bars with labels, a tooltip, and keys',
  },
  {
    budget: 7_860,
    code: bundleOf({
      imports: ['label', 'place'], marks: bars("{ place: place({ position: 'inside_top' }) }"),
    }),
    modules: [...words, 'internal/ink', 'internal/paint', 'place'],
    name: 'bars with labels inside, a tooltip, and keys',
  },
  {
    budget: 7_560,
    code: bundleOf({
      imports: ['label', 'template'], marks: bars("{ text: template('{name}: {value}') }"),
    }),
    modules: [...words, 'number', 'template'],
    name: 'bars with own words, a tooltip, and keys',
  },
]

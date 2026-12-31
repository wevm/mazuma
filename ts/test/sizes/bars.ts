import { bundleOf, type Case } from '../sizes.js'

export const cases: readonly Case[] = [
  {
    budget: 4_360,
    code: bundleOf({ parts: [] }),
    modules: [],
    name: 'a bar chart',
  },
  {
    // The owner of the library set this limit.
    budget: 5_120,
    code: bundleOf(),
    modules: ['keys', 'tooltip'],
    name: 'a bar chart with a tooltip and with keys',
  },
]

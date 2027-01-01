import { limit } from '../bytes.js'
import { bundleOf, type Case } from '../sizes.js'

export const cases: readonly Case[] = [
  {
    budget: 4_350,
    code: bundleOf({ parts: [] }),
    modules: [],
    name: 'a bar chart',
  },
  {
    budget: limit,
    code: bundleOf(),
    modules: ['Keys', 'Tooltip'],
    name: 'a bar chart with a tooltip and with keys',
  },
]

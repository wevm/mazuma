// Small charts for tests of what a reader does. Their values are easy to read in a tooltip.

import type { Chart } from '@wevm/sanguine'

export const revenue: Chart = {
  axes: { y: { format: '$' } },
  data: [
    { month: 'Jan', revenue: 41200 },
    { month: 'Feb', revenue: 38900 },
    { month: 'Mar', revenue: 52300 },
    { month: 'Apr', revenue: 49800 },
  ],
  marks: [{ type: 'bar', x: 'month', y: 'revenue' }],
  title: 'Revenue',
}

export const visits: Chart = {
  data: [
    { day: 'Mon', direct: 12, search: 30 },
    { day: 'Tue', direct: 48, search: 22 },
    { day: 'Wed', direct: 16, search: 41 },
    { day: 'Thu', direct: 51, search: 18 },
  ],
  marks: [{ type: 'line', x: 'day', y: ['direct', 'search'] }],
}

export const fees: Chart = {
  data: [
    { fees: 50, way: 'Card' },
    { fees: 30, way: 'Bank' },
    { fees: 20, way: 'Cash' },
  ],
  marks: [{ inner: 0.6, type: 'arc', value: 'fees' }],
  title: 'Fees',
}

/** A tree that opens a branch on a click. */
export const modules: Chart = {
  data: {
    children: [
      {
        children: [
          { name: 'dom', value: 30 },
          { name: 'core', value: 20 },
        ],
        name: 'react',
      },
      { name: 'app', value: 40 },
    ],
    name: 'bundle',
  },
  marks: [{ drill: true, type: 'tree' }],
  title: 'Modules',
}

export const people: Chart = {
  data: [
    { height: 160, team: 'Red', weight: 52 },
    { height: 172, team: 'Red', weight: 70 },
    { height: 181, team: 'Blue', weight: 77 },
    { height: 190, team: 'Blue', weight: 95 },
  ],
  marks: [{ fill: 'team', type: 'dot', x: 'height', y: 'weight' }],
}

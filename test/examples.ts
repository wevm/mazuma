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

export const people: Chart = {
  data: [
    { height: 160, team: 'Red', weight: 52 },
    { height: 172, team: 'Red', weight: 70 },
    { height: 181, team: 'Blue', weight: 77 },
    { height: 190, team: 'Blue', weight: 95 },
  ],
  marks: [{ fill: 'team', type: 'dot', x: 'height', y: 'weight' }],
}

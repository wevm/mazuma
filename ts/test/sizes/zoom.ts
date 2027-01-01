import { bundleOf, type Case } from '../sizes.js'

const range = "axes: Axes.zoom({ range: ['Jan', 'Feb'] }),"
const cut = ['internal/cut', 'internal/ends', 'Keys', 'Tooltip', 'Axes']
const moved = [
  ...cut,
  'Curve',
  'internal/path',
  'Explore',
  'internal/explorer',
  'internal/play',
  'internal/spans',
]

/** Writes an app with bars that zoom. */
const toCode = (chart: string, controls: readonly string[]) =>
  bundleOf({
    chart,
    parts: [
      'Parts.tooltip()',
      `Parts.explore([${controls.join(', ')}])`,
      'Parts.keys()',
    ],
  })

/** Returns the case of one control. */
const caseOf = (
  control: string,
  budget: number,
  modules: readonly string[] = [],
): Case => ({
  budget,
  code: toCode(range, [control]),
  modules: [...moved, 'Controls', ...modules],
  name: `bars with a range and with ${control}`,
})

const brush = 'axes: Axes.zoom({ brush: Axes.brush }),'
const brushed = [...moved, 'internal/brush', 'internal/paint']

export const cases: readonly Case[] = [
  {
    budget: 8_070,
    code: bundleOf({ chart: range }),
    modules: cut,
    name: 'bars with a range, a tooltip, and keys',
  },
  {
    budget: 10_880,
    code: toCode(range, []),
    modules: moved,
    name: 'bars with a range that an app moves',
  },
  caseOf('Controls.drag', 12_040, ['internal/paint']),
  caseOf('Controls.pinch', 11_480),
  caseOf('Controls.shortcuts', 11_540),
  caseOf('Controls.wheel', 11_370),
  {
    budget: 12_670,
    code: toCode(brush, []),
    modules: brushed,
    name: 'bars with a brush',
  },
  {
    budget: 14_630,
    code: toCode(brush, [
      'Controls.drag',
      'Controls.pinch',
      'Controls.shortcuts',
      'Controls.wheel',
      'Controls.resetButton()',
    ]),
    modules: [...brushed, 'Controls'],
    name: 'bars with a brush and with every control',
  },
]

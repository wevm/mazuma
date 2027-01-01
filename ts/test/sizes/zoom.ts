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
      'Tooltip.create()',
      `Explore.create([${controls.join(', ')}])`,
      'Keys.create()',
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
  modules: [...moved, 'Control', ...modules],
  name: `bars with a range and with ${control}`,
})

const brush = 'axes: Axes.zoom({ brush: Control.brush }),'
const brushed = [...moved, 'Control', 'internal/brush', 'internal/paint']

export const cases: readonly Case[] = [
  {
    budget: 8_000,
    code: bundleOf({ chart: range }),
    modules: cut,
    name: 'bars with a range, a tooltip, and keys',
  },
  {
    budget: 10_690,
    code: toCode(range, []),
    modules: moved,
    name: 'bars with a range that an app moves',
  },
  caseOf('Control.drag', 11_810, ['internal/paint']),
  caseOf('Control.pinch', 11_280),
  caseOf('Control.shortcuts', 11_340),
  caseOf('Control.wheel', 11_180),
  {
    budget: 12_380,
    code: toCode(brush, []),
    modules: brushed,
    name: 'bars with a brush',
  },
  {
    budget: 14_300,
    code: toCode(brush, [
      'Control.drag',
      'Control.pinch',
      'Control.shortcuts',
      'Control.wheel',
      'Control.resetButton()',
    ]),
    modules: brushed,
    name: 'bars with a brush and with every control',
  },
]

import { bundleOf, type Case } from '../sizes.js'

const range = "axes: zoom({ range: ['Jan', 'Feb'] }),"
const parts = ['tooltip', 'explore', 'keys']
const cut = ['internal/cut', 'internal/ends', 'keys', 'tooltip', 'zoom']
const moved = [
  ...cut,
  'curve',
  'explore',
  'internal/explorer',
  'internal/play',
  'internal/spans',
]

/** Writes an app with bars that zoom. */
const toCode = (
  chart: string,
  controls: readonly string[],
  more: readonly string[] = [],
) =>
  bundleOf({ chart, imports: ['zoom', ...controls, ...more], parts }).replace(
    'explore()',
    `explore([${controls.join(', ')}])`,
  )

/** Returns the case of one control. */
const caseOf = (
  control: string,
  budget: number,
  modules: readonly string[],
): Case => ({
  budget,
  code: toCode(range, [control]),
  modules: [...moved, ...modules],
  name: `bars with a range and with ${control}`,
})

const controls = ['drag', 'pinch', 'shortcuts', 'wheel']

export const cases: readonly Case[] = [
  {
    budget: 8_050,
    code: bundleOf({ chart: range, imports: ['zoom'] }),
    modules: cut,
    name: 'bars with a range, a tooltip, and keys',
  },
  {
    budget: 10_760,
    code: toCode(range, []),
    modules: moved,
    name: 'bars with a range that an app moves',
  },
  caseOf('drag', 11_910, ['drag', 'internal/paint']),
  caseOf('pinch', 11_370, ['pinch']),
  caseOf('shortcuts', 11_430, ['shortcuts']),
  caseOf('wheel', 11_250, ['wheel']),
  {
    budget: 12_490,
    code: toCode('axes: zoom({ brush }),', [], ['brush']),
    modules: [...moved, 'brush', 'internal/paint'],
    name: 'bars with a brush',
  },
  {
    budget: 14_420,
    code: toCode('axes: zoom({ brush }),', controls, [
      'brush',
      'resetButton',
    ]).replace('wheel])', 'wheel, resetButton()])'),
    modules: [...moved, ...controls, 'brush', 'internal/paint', 'reset_button'],
    name: 'bars with a brush and with every control',
  },
]

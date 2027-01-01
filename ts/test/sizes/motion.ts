import { bundleOf, type Case } from '../sizes.js'

const parts = ['Tooltip.create()', 'Keys.create()', 'Motion.create()']
const modules = [
  'internal/ghost',
  'internal/identity',
  'internal/player',
  'internal/progress',
  'internal/ways',
  'Keys',
  'Motion',
  'Tooltip',
]
const lines = [
  '-Bar',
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
    budget: 9_350,
    code: bundleOf({ parts }),
    modules,
    name: 'bars that move, with a tooltip and with keys',
  },
  {
    budget: 13_580,
    code: bundleOf({
      marks: ["Arc.create({ names: 'month', value: 'revenue' })"],
      parts: [
        'Tooltip.create()',
        'Keys.create()',
        'Motion.create({ turn: Morph.round })',
      ],
    }),
    modules: [
      ...modules,
      '-internal/entries',
      '-internal/upright',
      '-internal/values',
      '-Bar',
      '-Scale',
      'internal/circle',
      'internal/frame',
      'internal/loops',
      'internal/paint',
      'internal/rings',
      'internal/round',
      'Arc',
      'internal/turn',
      'Morph',
    ],
    name: 'a pie that moves, with a tooltip and with keys',
  },
  {
    budget: 12_700,
    code: bundleOf({
      marks: ["Line.create({ x: 'month', y: 'revenue' })"],
      parts: [
        'Tooltip.create()',
        'Keys.create()',
        'Motion.create({ morph: Morph.lines })',
      ],
    }),
    modules: [...modules, ...lines, 'internal/morph', 'Morph'],
    name: 'a line that moves when its rows change, with a tooltip and with keys',
  },
  {
    budget: 10_740,
    code: bundleOf({
      marks: [
        "Mark.moved(Bar.create({ x: 'month', y: 'revenue' }), ({ to }) => to)",
      ],
      parts,
    }),
    modules: [...modules, 'internal/moved', 'Mark'],
    name: 'bars that a function moves, with a tooltip and with keys',
  },
  {
    budget: 5_880,
    code: bundleOf({
      parts: ['Tooltip.create()', 'Keys.create()', 'KeepColors.create()'],
    }),
    modules: [
      'Marker',
      'internal/outline',
      'internal/marker',
      'Curve',
      'internal/path',
      'internal/paint',
      'KeepColors',
      'Keys',
      'Legend',
      'Legend',
      'internal/tint',
      'Tooltip',
    ],
    name: 'bars that keep the colors of their names, with a tooltip and with keys',
  },
]

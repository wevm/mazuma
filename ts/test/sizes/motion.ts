import { bundleOf, type Case } from '../sizes.js'

const parts = ['Parts.tooltip()', 'Parts.keys()', 'Parts.motion()']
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
    budget: 9_390,
    code: bundleOf({ parts }),
    modules,
    name: 'bars that move, with a tooltip and with keys',
  },
  {
    budget: 13_580,
    code: bundleOf({
      marks: ["Marks.arc({ names: 'month', value: 'revenue' })"],
      parts: [
        'Parts.tooltip()',
        'Parts.keys()',
        'Parts.motion({ morph: Morph.round })',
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
    budget: 12_710,
    code: bundleOf({
      marks: ["Marks.line({ x: 'month', y: 'revenue' })"],
      parts: [
        'Parts.tooltip()',
        'Parts.keys()',
        'Parts.motion({ morph: Morph.lines })',
      ],
    }),
    modules: [...modules, ...lines, 'internal/morph', 'Morph'],
    name: 'a line that moves when its rows change, with a tooltip and with keys',
  },
  {
    budget: 10_780,
    code: bundleOf({
      marks: [
        "Marks.moved(Marks.bar({ x: 'month', y: 'revenue' }), ({ to }) => to)",
      ],
      parts,
    }),
    modules: [...modules, 'internal/moved', 'Mark'],
    name: 'bars that a function moves, with a tooltip and with keys',
  },
  {
    budget: 5_920,
    code: bundleOf({
      parts: ['Parts.tooltip()', 'Parts.keys()', 'Parts.keepColors()'],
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

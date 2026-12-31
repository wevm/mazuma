import { bundleOf, type Case } from '../sizes.js'

const parts = ['tooltip', 'keys', 'motion']
const modules = [
  'internal/ghost',
  'internal/identity',
  'internal/player',
  'internal/progress',
  'internal/ways',
  'keys',
  'motion',
  'tooltip',
]
const lines = [
  '-marks/bar',
  'curve',
  'internal/ends',
  'internal/lines',
  'internal/symbol',
  'marks/line',
]

export const cases: readonly Case[] = [
  {
    budget: 9_200,
    code: bundleOf({ parts }),
    modules,
    name: 'bars that move, with a tooltip and with keys',
  },
  {
    budget: 13_470,
    code: bundleOf({
      imports: ['arc'],
      marks: ["arc({ names: 'month', value: 'revenue' })"],
      parts,
    })
      .replace('motion()', 'motion({ turn: Sanguine.turn })')
      .replace(
        'import {',
        "import * as Sanguine from '@wevm/sanguine'\n    import {",
      ),
    modules: [
      ...modules,
      '-internal/entries',
      '-internal/upright',
      '-internal/values',
      '-marks/bar',
      '-scales/band',
      'internal/circle',
      'internal/frame',
      'internal/loops',
      'internal/paint',
      'internal/rings',
      'internal/round',
      'marks/arc',
      'turn',
    ],
    name: 'a pie that moves, with a tooltip and with keys',
  },
  {
    budget: 12_450,
    code: bundleOf({ marks: ["line({ x: 'month', y: 'revenue' })"], parts })
      .replace('motion()', 'motion({ morph: Sanguine.morph })')
      .replace(
        'import {',
        "import * as Sanguine from '@wevm/sanguine'\n    import {",
      ),
    modules: [...modules, ...lines, 'morph'],
    name: 'a line that moves when its rows change, with a tooltip and with keys',
  },
  {
    budget: 10_540,
    code: bundleOf({
      imports: ['bar', 'moved'],
      marks: ["moved(bar({ x: 'month', y: 'revenue' }), ({ to }) => to)"],
      parts,
    }),
    modules: [...modules, 'moved'],
    name: 'bars that a function moves, with a tooltip and with keys',
  },
  {
    budget: 5_880,
    code: bundleOf({ parts: ['tooltip', 'keys', 'keepColors'] }),
    modules: [
      'internal/symbol',
      'curve',
      'internal/paint',
      'keep_colors',
      'keys',
      'named',
      'tint',
      'tooltip',
    ],
    name: 'bars that keep the colors of their names, with a tooltip and with keys',
  },
]

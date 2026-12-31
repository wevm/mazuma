import { bundleOf, type Case } from '../sizes.js'

const parts = ['tooltip', 'keys', 'motion']
const modules = [
  'internal/ghost', 'internal/identity', 'internal/player', 'internal/progress', 'internal/ways',
  'keys', 'motion', 'tooltip',
]
const lines = [
  '-marks/bar', 'curve', 'internal/ends', 'internal/lines', 'internal/symbol', 'marks/line',
]

export const cases: readonly Case[] = [
  {
    budget: 8_700,
    code: bundleOf({ parts }),
    modules,
    name: 'bars that move, with a tooltip and with keys',
  },
  {
    budget: 11_900,
    code: bundleOf({ marks: ["line({ x: 'month', y: 'revenue' })"], parts }).replace(
      'motion()', 'motion({ morph: Sanguine.morph })',
    ).replace('import {', "import * as Sanguine from '#sanguine'\n    import {"),
    modules: [...modules, ...lines, 'morph'],
    name: 'a line that moves when its rows change, with a tooltip and with keys',
  },
  {
    budget: 9_940,
    code: bundleOf({
      imports: ['bar', 'moved'],
      marks: ["moved(bar({ x: 'month', y: 'revenue' }), ({ to }) => to)"],
      parts,
    }),
    modules: [...modules, 'moved'],
    name: 'bars that a function moves, with a tooltip and with keys',
  },
  {
    budget: 5_870,
    code: bundleOf({ parts: ['tooltip', 'keys', 'keepColors'] }),
    modules: ['internal/symbol', 'curve', 'keep_colors', 'keys', 'named', 'tint', 'tooltip'],
    name: 'bars that keep the colors of their names, with a tooltip and with keys',
  },
]

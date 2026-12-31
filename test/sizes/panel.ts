import { bundleOf, type Case } from '../sizes.js'

/** The modules of a panel that shows every value at a position. */
const modules = [
  'cursors', 'internal/extent', 'internal/places', 'internal/pointer', 'internal/sizes',
  'internal/spring', 'internal/stops', 'internal/surface', 'internal/trail', 'keys', 'panel',
  'shared',
]

const parts = ['panel', 'keys']

export const cases: readonly Case[] = [
  {
    budget: 10_480,
    code: bundleOf({ parts }),
    modules,
    name: 'bars with a panel and with keys',
  },
  {
    budget: 10_850,
    code: bundleOf({ parts: ['panel', 'arrows'] }),
    modules: [...modules, 'arrows'],
    name: 'bars with a panel and with every key',
  },
  {
    budget: 11_660,
    code: bundleOf({ imports: ['single'], parts }).replace('panel()', 'panel({ mode: single })'),
    modules: [...modules, 'internal/room', 'single'],
    name: 'bars with a panel for one mark at a time',
  },
  {
    budget: 12_320,
    code: bundleOf({ imports: ['around'], parts }).replace('panel()', 'panel({ mode: around })'),
    modules: [...modules, 'around', 'internal/room'],
    name: 'bars with a panel for charts without straight axes',
  },
]

import { bundleOf, type Case } from '../sizes.js'

/** The modules of a panel that shows every value at a position. */
const modules = [
  'Cursor',
  'internal/extent',
  'internal/places',
  'internal/pointer',
  'internal/sizes',
  'internal/spring',
  'internal/stops',
  'internal/surface',
  'internal/trail',
  'Keys',
  'Panel',
  'Mode',
]

const parts = ['Parts.panel()', 'Parts.keys()']

export const cases: readonly Case[] = [
  {
    budget: 10_950,
    code: bundleOf({ parts }),
    modules,
    name: 'bars with a panel and with keys',
  },
  {
    budget: 11_320,
    code: bundleOf({ parts: ['Parts.panel()', 'Parts.arrows()'] }),
    modules: [...modules, 'Arrows'],
    name: 'bars with a panel and with every key',
  },
  {
    budget: 12_170,
    code: bundleOf({
      parts: ['Parts.panel({ mode: Mode.single })', 'Parts.keys()'],
    }),
    modules: [...modules, 'internal/room', 'Mode'],
    name: 'bars with a panel for one mark at a time',
  },
  {
    budget: 12_740,
    code: bundleOf({
      parts: ['Parts.panel({ mode: Mode.around })', 'Parts.keys()'],
    }),
    modules: [...modules, 'Mode', 'internal/room'],
    name: 'bars with a panel for charts without straight axes',
  },
  {
    budget: 11_580,
    code: bundleOf({ parts: [...parts, 'Parts.events()'] }),
    modules: [...modules, 'Events', 'internal/owner'],
    name: 'bars with a panel and with events',
  },
  {
    budget: 11_840,
    code: bundleOf({ parts: [...parts, 'Parts.names()'] }),
    modules: [...modules, 'internal/owner', 'Names'],
    name: 'bars with a panel and with names that respond',
  },
  {
    budget: 6_000,
    code: bundleOf({
      parts: ['Parts.tooltip()', 'Parts.keys()', "Parts.linked('sales')"],
    }),
    modules: ['Keys', 'Linked', 'Match', 'internal/match', 'Tooltip'],
    name: 'linked bars with a tooltip and with keys',
  },
]

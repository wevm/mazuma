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

const parts = ['Panel.create()', 'Keys.create()']

export const cases: readonly Case[] = [
  {
    budget: 10_600,
    code: bundleOf({ parts }),
    modules,
    name: 'bars with a panel and with keys',
  },
  {
    budget: 10_990,
    code: bundleOf({ parts: ['Panel.create()', 'Arrows.create()'] }),
    modules: [...modules, 'Arrows'],
    name: 'bars with a panel and with every key',
  },
  {
    budget: 11_770,
    code: bundleOf({
      parts: ['Panel.create({ mode: Mode.single })', 'Keys.create()'],
    }),
    modules: [...modules, 'internal/room', 'Mode'],
    name: 'bars with a panel for one mark at a time',
  },
  {
    budget: 12_340,
    code: bundleOf({
      parts: ['Panel.create({ mode: Mode.around })', 'Keys.create()'],
    }),
    modules: [...modules, 'Mode', 'internal/room'],
    name: 'bars with a panel for charts without straight axes',
  },
  {
    budget: 11_200,
    code: bundleOf({ parts: [...parts, 'Events.create()'] }),
    modules: [...modules, 'Events', 'internal/owner'],
    name: 'bars with a panel and with events',
  },
  {
    budget: 11_460,
    code: bundleOf({ parts: [...parts, 'Names.create()'] }),
    modules: [...modules, 'internal/owner', 'Names'],
    name: 'bars with a panel and with names that respond',
  },
  {
    budget: 5_930,
    code: bundleOf({
      parts: ['Tooltip.create()', 'Keys.create()', "Linked.create('sales')"],
    }),
    modules: ['Keys', 'Linked', 'Match', 'internal/match', 'Tooltip'],
    name: 'linked bars with a tooltip and with keys',
  },
]

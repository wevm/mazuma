import { bundleOf, type Case } from '../sizes.js'

/** The modules of every chart without straight axes, with a tooltip and with keys. */
const shared = [
  '-internal/upright',
  '-marks/bar',
  'internal/frame',
  'internal/round',
  'keys',
  'tooltip',
]

/** The modules of a mark that needs no axes. */
const round = [
  ...shared,
  '-internal/entries',
  '-internal/values',
  '-scales/band',
]

/** The modules of an angle and a radius in place of straight axes. */
const polar = shared

const pie = "names: 'month', value: 'revenue'"
const tree =
  "data: { children: [{ name: 'dom', value: 130 }, { name: 'core', value: 9 }] }"
const links = "data: [{ source: 'Card', target: 'Settled', value: 420 }]"

export const cases: readonly Case[] = [
  {
    budget: 6_640,
    code: bundleOf({ marks: [`arc({ ${pie} })`] }),
    modules: [...round, 'internal/circle', 'internal/paint', 'marks/arc'],
    name: 'a pie with a tooltip and with keys',
  },
  {
    budget: 8_710,
    code: bundleOf({
      imports: ['arcLabel'],
      marks: [`arc({ label: arcLabel(), ${pie} })`],
    }),
    modules: [
      ...round,
      'internal/beside',
      'internal/circle',
      'internal/paint',
      'internal/places',
      'marks/arc',
      'marks/arc_label',
    ],
    name: 'a pie with labels, a tooltip, and keys',
  },
  {
    budget: 9_170,
    code: bundleOf({
      chart: 'summary: centered(total),',
      imports: ['arcLabel', 'centered', 'total'],
      marks: [`arc({ inner: 0.6, label: arcLabel(), ${pie} })`],
    }),
    modules: [
      ...round,
      'centered',
      'internal/beside',
      'internal/circle',
      'internal/paint',
      'internal/places',
      'marks/arc',
      'marks/arc_label',
      'summary',
    ],
    name: 'a ring with labels, a key number, a tooltip, and keys',
  },
  {
    budget: 6_910,
    code: bundleOf({
      marks: [
        `arc({ end: 0, start: 180, ${pie} })`,
        'needle({ end: 0, start: 180, value: 9e3 })',
      ],
    }),
    modules: [
      ...round,
      'internal/circle',
      'internal/paint',
      'marks/arc',
      'marks/needle',
    ],
    name: 'a gauge with a needle, a tooltip, and keys',
  },
  {
    budget: 6_900,
    code: bundleOf({
      imports: ['corners'],
      marks: [`arc({ corners: corners(4), ${pie} })`],
    }),
    modules: [
      ...round,
      'corners',
      'internal/circle',
      'internal/paint',
      'marks/arc',
    ],
    name: 'a pie with round corners, a tooltip, and keys',
  },
  {
    budget: 7_970,
    code: bundleOf({
      imports: ['arcInside'],
      marks: [`arc({ label: arcInside(), ${pie} })`],
    }),
    modules: [
      ...round,
      'internal/beside',
      'internal/circle',
      'internal/ink',
      'internal/paint',
      'internal/places',
      'marks/arc',
      'marks/arc_inside',
    ],
    name: 'a pie with words inside, a tooltip, and keys',
  },
  {
    budget: 5_450,
    code: bundleOf({ marks: [`funnel({ ${pie} })`] }),
    modules: [...round, 'curve', 'marks/funnel'],
    name: 'a funnel with a tooltip and with keys',
  },
  {
    budget: 6_410,
    code: bundleOf({
      imports: ['funnelLabel'],
      marks: [`funnel({ label: funnelLabel(), ${pie} })`],
    }),
    modules: [
      ...round,
      'curve',
      'internal/beside',
      'internal/places',
      'marks/funnel',
      'marks/funnel_label',
    ],
    name: 'a funnel with labels, a tooltip, and keys',
  },
  {
    budget: 6_790,
    code: bundleOf({ marks: [`treemap({ ${tree} })`] }),
    modules: [
      ...round,
      'internal/beside',
      'internal/paint',
      'internal/shade',
      'internal/squarify',
      'internal/tree',
      'marks/treemap',
    ],
    name: 'a treemap with a tooltip and with keys',
  },
  {
    budget: 7_430,
    code: bundleOf({
      imports: ['treemapLabel'],
      marks: [`treemap({ ${tree}, label: treemapLabel() })`],
    }),
    modules: [
      ...round,
      'internal/beside',
      'internal/ink',
      'internal/paint',
      'internal/places',
      'internal/shade',
      'internal/squarify',
      'internal/tree',
      'marks/treemap',
      'marks/treemap_label',
    ],
    name: 'a treemap with labels, a tooltip, and keys',
  },
  {
    budget: 7_360,
    code: bundleOf({
      imports: ['drill'],
      marks: [`treemap({ ${tree}, drill: drill() })`],
    }),
    modules: [
      ...round,
      'drill',
      'internal/beside',
      'internal/paint',
      'internal/shade',
      'internal/squarify',
      'internal/tree',
      'marks/treemap',
    ],
    name: 'a treemap with branches that open, a tooltip, and keys',
  },
  {
    budget: 7_030,
    code: bundleOf({ marks: [`sunburst({ ${tree} })`] }),
    modules: [
      ...round,
      'internal/circle',
      'internal/paint',
      'internal/shade',
      'internal/tree',
      'marks/sunburst',
    ],
    name: 'a sunburst with a tooltip and with keys',
  },
  {
    budget: 8_150,
    code: bundleOf({
      imports: ['sunburstLabel'],
      marks: [`sunburst({ ${tree}, label: sunburstLabel() })`],
    }),
    modules: [
      ...round,
      'internal/beside',
      'internal/circle',
      'internal/ink',
      'internal/paint',
      'internal/places',
      'internal/shade',
      'internal/tree',
      'marks/sunburst',
      'marks/sunburst_label',
    ],
    name: 'a sunburst with labels, a tooltip, and keys',
  },
  {
    budget: 6_450,
    code: bundleOf({ marks: [`flow({ ${links} })`] }),
    modules: [...round, 'internal/circle', 'internal/paint', 'marks/flow'],
    name: 'a flow with a tooltip and with keys',
  },
  {
    budget: 7_780,
    code: bundleOf({
      imports: ['flowLabel'],
      marks: [`flow({ ${links}, label: flowLabel() })`],
    }),
    modules: [
      ...round,
      'internal/beside',
      'internal/circle',
      'internal/extent',
      'internal/paint',
      'internal/places',
      'marks/flow',
      'marks/flow_label',
    ],
    name: 'a flow with labels, a tooltip, and keys',
  },
  {
    budget: 10_310,
    code: bundleOf({
      chart: 'axes: polar(),',
      imports: ['polar'],
      marks: ["polarLine({ x: 'month', y: 'revenue' })"],
    }),
    modules: [
      ...polar,
      'axes',
      'curve',
      'internal/around',
      'internal/beside',
      'internal/circle',
      'internal/ends',
      'internal/extent',
      'internal/lines',
      'internal/paint',
      'internal/places',
      'internal/symbol',
      'internal/wheel',
      'marks/polar_line',
      'polar',
    ],
    name: 'a radar with a tooltip and with keys',
  },
  {
    budget: 10_220,
    code: bundleOf({
      chart: 'axes: polar(),',
      imports: ['polar'],
      marks: ["polarBar({ x: 'month', y: 'revenue' })"],
    }),
    modules: [
      ...polar,
      'axes',
      'internal/around',
      'internal/beside',
      'internal/circle',
      'internal/extent',
      'internal/paint',
      'internal/places',
      'internal/wheel',
      'marks/polar_bar',
      'polar',
    ],
    name: 'a rose with a tooltip and with keys',
  },
  {
    budget: 11_320,
    code: bundleOf({
      chart: "axes: polar({}, { angle: 'y' }),",
      imports: ['polar', 'polarLabel'],
      marks: ["polarBar({ label: polarLabel(), x: 'month', y: 'revenue' })"],
    }),
    modules: [
      ...polar,
      'axes',
      'internal/around',
      'internal/beside',
      'internal/circle',
      'internal/extent',
      'internal/ink',
      'internal/paint',
      'internal/places',
      'internal/wheel',
      'marks/polar_bar',
      'marks/polar_label',
      'polar',
    ],
    name: 'rings with labels, a tooltip, and keys',
  },
]

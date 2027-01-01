import { bundleOf, type Case } from '../sizes.js'

/**
 * The modules of every chart without straight axes, with a tooltip and with
 * keys.
 */
const shared = [
  '-internal/upright',
  '-Bar',
  'internal/frame',
  'internal/round',
  'Keys',
  'Tooltip',
]

/** The modules of a mark that needs no axes. */
const round = [...shared, '-internal/entries', '-internal/values', '-Scale']

/** The modules of an angle and a radius in place of straight axes. */
const polar = shared

const pie = "names: 'month', value: 'revenue'"
const tree =
  "data: { children: [{ name: 'dom', value: 130 }, { name: 'core', value: 9 }] }"
const links = "data: [{ source: 'Card', target: 'Settled', value: 420 }]"

export const cases: readonly Case[] = [
  {
    budget: 6_610,
    code: bundleOf({ marks: [`Arc.create({ ${pie} })`] }),
    modules: [...round, 'internal/circle', 'internal/paint', 'Arc'],
    name: 'a pie with a tooltip and with keys',
  },
  {
    budget: 8_690,
    code: bundleOf({
      marks: [`Arc.create({ label: Label.arc(), ${pie} })`],
    }),
    modules: [
      ...round,
      'internal/beside',
      'internal/circle',
      'internal/paint',
      'internal/places',
      'Arc',
      'internal/arcLabel',
      'Label',
    ],
    name: 'a pie with labels, a tooltip, and keys',
  },
  {
    budget: 9_170,
    code: bundleOf({
      chart: 'summary: Summary.centered(Summary.total),',
      marks: [`Arc.create({ inner: 0.6, label: Label.arc(), ${pie} })`],
    }),
    modules: [
      ...round,
      'Summary',
      'internal/beside',
      'internal/circle',
      'internal/paint',
      'internal/places',
      'Arc',
      'internal/arcLabel',
      'Label',
      'Summary',
    ],
    name: 'a ring with labels, a key number, a tooltip, and keys',
  },
  {
    budget: 6_890,
    code: bundleOf({
      marks: [
        `Arc.create({ end: 0, start: 180, ${pie} })`,
        'Needle.create({ end: 0, start: 180, value: 9e3 })',
      ],
    }),
    modules: [...round, 'internal/circle', 'internal/paint', 'Arc', 'Needle'],
    name: 'a gauge with a needle, a tooltip, and keys',
  },
  {
    budget: 6_880,
    code: bundleOf({
      marks: [`Arc.create({ corners: Look.corners(4), ${pie} })`],
    }),
    modules: [...round, 'Look', 'internal/circle', 'internal/paint', 'Arc'],
    name: 'a pie with round corners, a tooltip, and keys',
  },
  {
    budget: 7_960,
    code: bundleOf({
      marks: [`Arc.create({ label: Label.arcInside(), ${pie} })`],
    }),
    modules: [
      ...round,
      'internal/beside',
      'internal/circle',
      'internal/ink',
      'internal/paint',
      'internal/places',
      'Arc',
      'Label',
    ],
    name: 'a pie with words inside, a tooltip, and keys',
  },
  {
    budget: 5_430,
    code: bundleOf({ marks: [`Funnel.create({ ${pie} })`] }),
    modules: [...round, 'Curve', 'internal/path', 'Funnel', 'internal/sizes'],
    name: 'a funnel with a tooltip and with keys',
  },
  {
    budget: 6_410,
    code: bundleOf({
      marks: [`Funnel.create({ label: Label.funnel(), ${pie} })`],
    }),
    modules: [
      ...round,
      'Curve',
      'internal/path',
      'internal/beside',
      'internal/places',
      'Funnel',
      'internal/sizes',
      'Label',
    ],
    name: 'a funnel with labels, a tooltip, and keys',
  },
  {
    budget: 6_820,
    code: bundleOf({ marks: [`Treemap.create({ ${tree} })`] }),
    modules: [
      ...round,
      'internal/beside',
      'internal/paint',
      'internal/shade',
      'internal/squarify',
      'internal/tree',
      'Treemap',
    ],
    name: 'a treemap with a tooltip and with keys',
  },
  {
    budget: 7_410,
    code: bundleOf({
      marks: [`Treemap.create({ ${tree}, label: Label.treemap() })`],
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
      'Treemap',
      'Label',
    ],
    name: 'a treemap with labels, a tooltip, and keys',
  },
  {
    budget: 7_400,
    code: bundleOf({
      marks: [`Treemap.create({ ${tree}, drill: Drill.create() })`],
    }),
    modules: [
      ...round,
      'Drill',
      'internal/beside',
      'internal/paint',
      'internal/shade',
      'internal/squarify',
      'internal/tree',
      'Treemap',
    ],
    name: 'a treemap with branches that open, a tooltip, and keys',
  },
  {
    budget: 7_040,
    code: bundleOf({ marks: [`Sunburst.create({ ${tree} })`] }),
    modules: [
      ...round,
      'internal/circle',
      'internal/paint',
      'internal/shade',
      'internal/tree',
      'Sunburst',
    ],
    name: 'a sunburst with a tooltip and with keys',
  },
  {
    budget: 8_130,
    code: bundleOf({
      marks: [`Sunburst.create({ ${tree}, label: Label.sunburst() })`],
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
      'Sunburst',
      'Label',
    ],
    name: 'a sunburst with labels, a tooltip, and keys',
  },
  {
    budget: 6_470,
    code: bundleOf({ marks: [`Flow.create({ ${links} })`] }),
    modules: [...round, 'internal/circle', 'internal/paint', 'Flow'],
    name: 'a flow with a tooltip and with keys',
  },
  {
    budget: 7_780,
    code: bundleOf({
      marks: [`Flow.create({ ${links}, label: Label.flow() })`],
    }),
    modules: [
      ...round,
      'internal/beside',
      'internal/circle',
      'internal/extent',
      'internal/paint',
      'internal/places',
      'Flow',
      'Label',
    ],
    name: 'a flow with labels, a tooltip, and keys',
  },
  {
    budget: 10_320,
    code: bundleOf({
      chart: 'axes: Axes.polar(),',
      marks: ["PolarLine.create({ x: 'month', y: 'revenue' })"],
    }),
    modules: [
      ...polar,
      'Axes',
      'Curve',
      'internal/path',
      'internal/around',
      'internal/beside',
      'internal/circle',
      'internal/ends',
      'internal/extent',
      'internal/lines',
      'internal/paint',
      'internal/places',
      'Marker',
      'internal/outline',
      'internal/marker',
      'internal/wheel',
      'internal/polarLines',
      'PolarLine',
      'internal/polarGrid',
      'Axes',
    ],
    name: 'a radar with a tooltip and with keys',
  },
  {
    budget: 10_200,
    code: bundleOf({
      chart: 'axes: Axes.polar(),',
      marks: ["PolarBar.create({ x: 'month', y: 'revenue' })"],
    }),
    modules: [
      ...polar,
      'Axes',
      'internal/around',
      'internal/beside',
      'internal/circle',
      'internal/extent',
      'internal/paint',
      'internal/places',
      'internal/wheel',
      'PolarBar',
      'internal/polarGrid',
      'Axes',
    ],
    name: 'a rose with a tooltip and with keys',
  },
  {
    budget: 11_380,
    code: bundleOf({
      chart: "axes: Axes.polar({}, { angle: 'y' }),",
      marks: [
        "PolarBar.create({ label: Label.polar(), x: 'month', y: 'revenue' })",
      ],
    }),
    modules: [
      ...polar,
      'Axes',
      'internal/around',
      'internal/beside',
      'internal/circle',
      'internal/extent',
      'internal/ink',
      'internal/paint',
      'internal/places',
      'internal/wheel',
      'PolarBar',
      'Label',
      'internal/polarGrid',
      'Axes',
    ],
    name: 'rings with labels, a tooltip, and keys',
  },
]

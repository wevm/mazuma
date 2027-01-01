import type { Theme as Theme_ } from '@wevm/sanguine'
import { place } from '@wevm/sanguine/internal/layout'
import { sizeOf } from '@wevm/sanguine/internal/sizes'
import { expect, test } from 'vite-plus/test'
import * as Color from '../color.js'
import { open } from '../file.js'
import type { Chart, Theme } from '../file.js'
import { render } from '../oracle.js'
import * as Themes from '../themes.js'

// WCAG 2.2 asks for this contrast of text that is smaller than 18 points.
const contrastMin = 4.5
const sizeMin = 11
// Two colors at a CIEDE2000 distance of 10 differ at a glance. The default
// theme keeps the system colors of Apple, and its closest pair is a little
// nearer.
const distanceMin = 9
const cardMin = 14

type Look = {
  readonly name: string
  /** The number of colors for series. */
  readonly series: number
  readonly theme?: Theme | undefined
}
const looks: readonly Look[] = [
  { name: 'the default theme', series: 5 },
  {
    name: 'an own theme',
    series: Themes.own.colors!.series!.length,
    theme: Themes.own,
  },
]
const cases = looks.flatMap((look) =>
  (['light', 'dark'] as const).map((appearance) => ({ ...look, appearance })),
)
type Case = (typeof cases)[number]

/** Draws a chart. The result leaves out the definitions, such as patterns. */
const draw = ({ appearance, theme }: Case, chart: Chart) =>
  render({ ...chart, theme }, { appearance }).replace(/<defs>.*<\/defs>/, '')

const contrast = (text: string | undefined, behind: string | undefined) =>
  Color.contrast(Color.parse(text ?? ''), Color.parse(behind ?? ''))

test.each(cases)(
  '$name in $appearance: no series looks like another or like the card',
  (item) => {
    const fields = Array.from({ length: item.series }, (_, i) => `s${i}`)
    const data = [0, 1].map((at) => ({
      at,
      ...Object.fromEntries(fields.map((name, i) => [name, i + at])),
    }))
    const svg = draw(item, {
      data,
      marks: [{ type: 'line', x: 'at', y: fields }],
    })
    const lines = Themes.find(svg, 'path').filter(
      (shape) => shape['fill'] === 'none',
    )
    const colors = lines.map((shape) => Color.parse(shape['stroke'] ?? ''))
    expect(colors).toHaveLength(fields.length)

    const { first, second, value, vision } = Color.least(colors)
    expect(
      value,
      `series ${first} and ${second} (${vision})`,
    ).toBeGreaterThanOrEqual(distanceMin)

    const card = Color.parse(Themes.find(svg, 'rect')[0]?.['fill'] ?? '')
    for (const [i, color] of colors.entries())
      for (const [name, see] of Object.entries(Color.visions)) {
        const distance = Color.difference(see(color), see(card))
        expect(distance, `series ${i} (${name})`).toBeGreaterThanOrEqual(
          cardMin,
        )
      }
  },
)

test.each(cases)(
  '$name in $appearance: each text has its size and its contrast',
  (item) => {
    const svg = draw(item, {
      axes: { y: { title: 'Dollars' } },
      data: ['Jan', 'Feb', 'Mar'].map((month, i) => ({
        costs: 20 + i,
        month,
        sales: 41 - i,
      })),
      marks: [
        { label: true, type: 'bar', x: 'month', y: ['sales', 'costs'] },
        { label: 'Goal', type: 'rule', y: 30 },
      ],
      subtitle: 'Per month',
      summary: 'total',
      title: 'Revenue',
    })
    const card = Themes.find(svg, 'rect')[0]?.['fill']
    const texts = Themes.find(svg, 'text')
    expect(texts.length).toBeGreaterThanOrEqual(15)
    for (const text of texts) {
      expect(Number(text['font-size'])).toBeGreaterThanOrEqual(sizeMin)
      expect(contrast(text['fill'], card), text['fill']).toBeGreaterThanOrEqual(
        contrastMin,
      )
    }
  },
)

test('the key number of the default theme has the font of the other text', () => {
  const data = [{ month: 'Jan', sales: 41 }]
  const marks: Chart['marks'] = [
    { label: true, type: 'bar', x: 'month', y: 'sales' },
  ]
  const svg = render({ data, marks, summary: 'total', title: 'Revenue' })
  const fonts = [...svg.matchAll(/ font-family="([^"]*)"/g)].map(
    ([, font]) => font,
  )
  expect(new Set(fonts).size).toBe(1)
})

test.each(cases)(
  '$name in $appearance: the values in a heatmap have contrast',
  (item) => {
    const data = Array.from({ length: 12 }, (_, i) => ({
      all: 'all',
      step: `${i}`,
      value: i,
    }))
    const svg = draw(item, {
      data,
      legend: false,
      marks: [
        { fill: 'value', label: true, type: 'cell', x: 'step', y: 'all' },
      ],
      width: 900,
    })
    const cells = Themes.find(svg, 'rect').slice(1)
    const labels = Themes.find(svg, 'text').filter(
      (text) => text['font-weight'] !== undefined,
    )
    expect(cells).toHaveLength(12)
    expect(labels).toHaveLength(12)
    for (const [i, label] of labels.entries()) {
      // A halo separates the text from any color behind it.
      const behind = label['stroke'] ?? cells[i]?.['fill']
      expect(
        contrast(label['fill'], behind),
        `cell ${i}`,
      ).toBeGreaterThanOrEqual(contrastMin)
    }
  },
)

test.each(cases)(
  '$name in $appearance: the text on the tooltip has contrast with it',
  (item) => {
    const { appearance, theme } = item
    const data = [{ month: 'Jan', sales: 1 }]
    const marks: Chart['marks'] = [{ type: 'bar', x: 'month', y: 'sales' }]
    // The panel of the package shows these colors, also the ones of an own
    // theme.
    const scene = place(open({ data, marks, theme }), 640)
    const read = (paint: Theme_.Paint) => paint[appearance === 'light' ? 0 : 1]
    const { background } = sizeOf(scene, 'tooltip')
    for (const name of ['label', 'quiet'] as const)
      expect(
        contrast(read(scene.theme[name]), read(background)),
        name,
      ).toBeGreaterThanOrEqual(contrastMin)
  },
)

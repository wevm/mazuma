import { expect, test } from 'vitest'
import * as Color from '../test/color.js'
import * as Themes from '../test/themes.js'

// WCAG 2.2 asks for this contrast of text that is smaller than 18 points.
const contrastMin = 4.5
const sizeMin = 11
// Two colors at a CIEDE2000 distance of 10 differ at a glance. The default theme keeps the system
// colors of Apple, and its closest pair is a little nearer.
const distances: Readonly<Record<string, number>> = { system: 9 }
const distanceMin = 11
const cardMin = 14

type Pair = { readonly dark: string; readonly light: string }
type File = {
  readonly colors: { readonly label: Pair; readonly quiet: Pair; readonly series: readonly Pair[] }
  readonly tooltip: { readonly background: Pair }
}

const contrast = (text: string | undefined, behind: string | undefined) =>
  Color.contrast(Color.parse(text ?? ''), Color.parse(behind ?? ''))

const cases = Themes.names.flatMap((theme) =>
  (['light', 'dark'] as const).map((appearance) => ({ appearance, theme })),
)

// The colors come from drawings, so a mistake between the file and the picture also fails.
test.each(cases)('$theme $appearance: no series looks like another or like the card', (item) => {
  const { appearance, theme } = item
  const fields = Themes.read<File>(theme).colors.series.map((_, i) => `s${i}`)
  const data = [0, 1].map((at) => ({
    at,
    ...Object.fromEntries(fields.map((name, i) => [name, i + at])),
  }))
  const chart = { data, marks: [{ type: 'line', x: 'at', y: fields }] }
  const svg = Themes.draw(chart, theme, appearance)
  const lines = Themes.find(svg, 'path').filter((shape) => shape['fill'] === 'none')
  const colors = lines.map((shape) => Color.parse(shape['stroke'] ?? ''))
  expect(colors).toHaveLength(fields.length)

  const { first, second, value, vision } = Color.least(colors)
  const pair = `series ${first} and ${second} (${vision})`
  expect(value, pair).toBeGreaterThanOrEqual(distances[theme] ?? distanceMin)

  const card = Color.parse(Themes.find(svg, 'rect')[0]?.['fill'] ?? '')
  for (const [i, color] of colors.entries())
    for (const [name, see] of Object.entries(Color.visions)) {
      const distance = Color.difference(see(color), see(card))
      expect(distance, `series ${i} (${name})`).toBeGreaterThanOrEqual(cardMin)
    }
})

test.each(cases)('$theme $appearance: each text has its size and its contrast', (item) => {
  const { appearance, theme } = item
  const chart = {
    axes: { y: { title: 'Dollars' } },
    data: ['Jan', 'Feb', 'Mar'].map((month, i) => ({ costs: 20 + i, month, sales: 41 - i })),
    marks: [
      { label: true, type: 'bar', x: 'month', y: ['sales', 'costs'] },
      { label: 'Goal', type: 'rule', y: 30 },
    ],
    subtitle: 'Per month',
    summary: 'total',
    title: 'Revenue',
  }
  const svg = Themes.draw(chart, theme, appearance)
  const card = Themes.find(svg, 'rect')[0]?.['fill']
  const texts = Themes.find(svg, 'text')
  expect(texts.length).toBeGreaterThanOrEqual(15)
  for (const text of texts) {
    expect(Number(text['font-size'])).toBeGreaterThanOrEqual(sizeMin)
    expect(contrast(text['fill'], card), text['fill']).toBeGreaterThanOrEqual(contrastMin)
  }
})

test.each(cases)('$theme $appearance: the values in a heatmap have contrast', (item) => {
  const { appearance, theme } = item
  const data = Array.from({ length: 12 }, (_, i) => ({ all: 'all', step: `${i}`, value: i }))
  const marks = [{ fill: 'value', label: true, type: 'cell', x: 'step', y: 'all' }]
  const svg = Themes.draw({ data, legend: false, marks, width: 900 }, theme, appearance)
  const cells = Themes.find(svg, 'rect').slice(1)
  const labels = Themes.find(svg, 'text').filter((text) => text['font-weight'] !== undefined)
  expect(cells).toHaveLength(12)
  expect(labels).toHaveLength(12)
  for (const [i, label] of labels.entries()) {
    // A halo separates the text from any color behind it.
    const behind = label['stroke'] ?? cells[i]?.['fill']
    expect(contrast(label['fill'], behind), `cell ${i}`).toBeGreaterThanOrEqual(contrastMin)
  }
})

// A picture has no tooltip, so these colors come from the file.
test.each(cases)('$theme $appearance: the text on the tooltip has contrast with it', (item) => {
  const { appearance, theme } = item
  const file = Themes.read<File>(theme)
  const surface = file.tooltip.background[appearance]
  for (const name of ['label', 'quiet'] as const) {
    const ratio = contrast(file.colors[name][appearance], surface)
    expect(ratio, name).toBeGreaterThanOrEqual(contrastMin)
  }
})

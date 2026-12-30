// Checks each theme file against the rules for contrast, color blindness, and text size. It reads
// the colors from drawings, so a mistake between the file and the picture also fails.
//
// Run `bun tests/themes/rules.ts` after `blood build sanguine.cli.main --release -o dist/sanguine`.

import * as fs from 'node:fs'
import * as path from 'node:path'
import * as Color from './color.js'

const root = path.join(import.meta.dir, '../..')
const folder = path.join(root, 'themes')
const names = fs.readdirSync(folder).map((file) => path.basename(file, '.json'))

// WCAG 2.2 asks for this contrast of text that is smaller than 18 points.
const contrastMin = 4.5
const sizeMin = 11
// Two colors at a CIEDE2000 distance of 10 differ at a glance. The default theme keeps the system
// colors of Apple, and its closest pair is a little nearer.
const distances: Readonly<Record<string, number>> = { system: 9 }
const distanceMin = 11
const cardMin = 14

/** The attributes of one element. */
type Shape = Readonly<Record<string, string>>

function draw(chart: object, theme: string, appearance: string): string {
  const file = path.join(folder, `${theme}.json`)
  const args = ['draw', '-', '--theme', file, '--appearance', appearance]
  const stdin = Buffer.from(JSON.stringify(chart))
  const result = Bun.spawnSync([path.join(root, 'dist/sanguine'), ...args], { stdin })
  if (result.exitCode !== 0) throw new Error(result.stdout.toString())
  // A definition holds the tiles of a pattern, and no part of the picture.
  return result.stdout.toString().replace(/<defs>.*<\/defs>/, '')
}

/** Returns the elements with a name, in their order. */
function find(svg: string, name: string): readonly Shape[] {
  return [...svg.matchAll(new RegExp(`<${name}((?: [a-z-]+="[^"]*")*)`, 'gi'))].map((found) => {
    const pairs = [...(found[1] ?? '').matchAll(/ ([a-zA-Z-]+)="([^"]*)"/g)]
    return Object.fromEntries(pairs.map(([, key = '', value = '']) => [key, value]))
  })
}

const problems: string[] = []
function report(theme: string, appearance: string, problem: string): void {
  problems.push(`${theme} ${appearance}: ${problem}`)
}

/** Checks that no two series look alike, for every way of seeing. */
function checkSeries(theme: string, appearance: string, count: number): void {
  const fields = Array.from({ length: count }, (_, i) => `s${i}`)
  const data = [0, 1].map((at) => ({
    at,
    ...Object.fromEntries(fields.map((name, i) => [name, i + at])),
  }))
  const chart = { data, marks: [{ type: 'line', x: 'at', y: fields }] }
  const svg = draw(chart, theme, appearance)
  const lines = find(svg, 'path').filter((shape) => shape['fill'] === 'none')
  const colors = lines.map((shape) => Color.parse(shape['stroke'] ?? ''))
  if (colors.length !== count) report(theme, appearance, `${colors.length} of ${count} lines`)
  const { first, second, value, vision } = Color.least(colors)
  const isApart = value >= (distances[theme] ?? distanceMin)
  const pair = `series ${first} and ${second}: ${value.toFixed(1)} (${vision})`
  console.log(`${isApart ? 'ok' : 'FAIL'} ${theme} ${appearance}, the closest are ${pair}`)
  if (!isApart) report(theme, appearance, pair)

  const card = Color.parse(find(svg, 'rect')[0]?.['fill'] ?? '')
  for (const [i, color] of colors.entries())
    for (const [name, see] of Object.entries(Color.visions))
      if (Color.difference(see(color), see(card)) < cardMin)
        report(theme, appearance, `series ${i} and the card look alike (${name})`)
}

const months = ['Jan', 'Feb', 'Mar']
const words = {
  axes: { y: { title: 'Dollars' } },
  data: months.map((month, i) => ({ costs: 20 + i, month, sales: 41 - i })),
  marks: [
    { label: true, type: 'bar', x: 'month', y: ['sales', 'costs'] },
    { label: 'Goal', type: 'rule', y: 30 },
  ],
  subtitle: 'Per month',
  summary: 'total',
  title: 'Revenue',
}

/** Checks the size of each text, and its contrast with the card. */
function checkTexts(theme: string, appearance: string): void {
  const svg = draw(words, theme, appearance)
  const card = Color.parse(find(svg, 'rect')[0]?.['fill'] ?? '')
  const texts = find(svg, 'text')
  if (texts.length < 15) report(theme, appearance, `${texts.length} texts`)
  for (const text of texts) {
    if (Number(text['font-size']) < sizeMin)
      report(theme, appearance, `a text has ${text['font-size']} px`)
    const ratio = Color.contrast(Color.parse(text['fill'] ?? ''), card)
    if (ratio < contrastMin) report(theme, appearance, `${text['fill']} has ${ratio.toFixed(1)}`)
  }
}

/** Checks the values inside the cells of a heatmap, from the palest to the strongest. */
function checkCells(theme: string, appearance: string): void {
  const data = Array.from({ length: 12 }, (_, i) => ({ all: 'all', step: `${i}`, value: i }))
  const marks = [{ fill: 'value', label: true, type: 'cell', x: 'step', y: 'all' }]
  const svg = draw({ data, legend: false, marks, width: 900 }, theme, appearance)
  const cells = find(svg, 'rect').slice(1)
  const labels = find(svg, 'text').filter((text) => text['font-weight'] !== undefined)
  if (cells.length !== 12 || labels.length !== 12)
    report(theme, appearance, `${cells.length} cells with ${labels.length} labels`)
  for (const [i, label] of labels.entries()) {
    // A halo separates the text from any color behind it.
    const behind = Color.parse(label['stroke'] ?? cells[i]?.['fill'] ?? '')
    const ratio = Color.contrast(Color.parse(label['fill'] ?? ''), behind)
    if (ratio < contrastMin) report(theme, appearance, `the label of cell ${i} has ${ratio}`)
  }
}

type Pair = { readonly dark: string; readonly light: string }
type File = {
  readonly colors: { readonly label: Pair; readonly quiet: Pair; readonly series: readonly Pair[] }
  readonly tooltip: { readonly background: Pair }
}

/** Checks the text on the tooltip. A picture has no tooltip, so its colors come from the file. */
function checkTooltip(theme: string, appearance: 'dark' | 'light', file: File): void {
  const surface = Color.parse(file.tooltip.background[appearance])
  for (const name of ['label', 'quiet'] as const) {
    const ratio = Color.contrast(Color.parse(file.colors[name][appearance]), surface)
    if (ratio < contrastMin) report(theme, appearance, `${name} on the tooltip has ${ratio}`)
  }
}

// The pairs of Sharma, Wu, and Dalal find most mistakes in the formula of the distance.
const known = [
  [[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425],
  [[50, -1.3802, -84.2814], [50, 0, -82.7485], 1.0],
  [[50, 2.5, 0], [50, 0, -2.5], 4.3065],
  [[60.2574, -34.0099, 36.2677], [60.4626, -34.1751, 39.4387], 1.2644],
  [[22.7233, 20.0904, -46.694], [23.0331, 14.973, -42.5619], 2.0373],
  [[2.0776, 0.0795, -1.135], [0.9033, -0.0636, -0.5514], 0.9082],
] as const
for (const [first, second, expected] of known) {
  const found = Color.distance(first, second)
  if (Math.abs(found - expected) > 1e-4) problems.push(`a distance is ${found}, not ${expected}`)
}

for (const theme of names)
  for (const appearance of ['light', 'dark'] as const) {
    const file: File = JSON.parse(fs.readFileSync(path.join(folder, `${theme}.json`), 'utf8'))
    checkSeries(theme, appearance, file.colors.series.length)
    checkTexts(theme, appearance)
    checkCells(theme, appearance)
    checkTooltip(theme, appearance, file)
  }

for (const problem of problems) console.error(`FAIL ${problem}`)
console.log(`${names.length} themes in 2 appearances, ${problems.length} failures.`)
process.exit(problems.length > 0 ? 1 : 0)

import { Chart, Label, Look, Marks, Texture } from 'mazuma'
import { expect, test } from 'vite-plus/test'

const data = [
  { month: 'Jan', note: 'Launch', sales: 4 },
  { month: 'Feb', note: null, sales: 9 },
]

/** Returns the words of a picture without the ones of its axes. */
const wordsOf = (svg: string) =>
  [...svg.matchAll(/font-weight="600".*>(.*)<\/text>/g)].map(
    ([, words]) => words,
  )

test('a function writes the words of a label from the row of its value', () => {
  const own = Label.create({
    text: ({ category, row, value }) => `${category} ${row['note']} ${value}`,
  })
  const marks = [Marks.bar({ label: own, x: 'month', y: 'sales' })]
  expect(wordsOf(Chart.toSvg({ data, marks }))).toEqual([
    'Jan Launch 4',
    'Feb null 9',
  ])
})

test('a mark without a label adds no words, and a function without letters leaves one out', () => {
  const own = Label.create({
    text: ({ row }) => (row['note'] as string | null) ?? '',
  })
  expect(
    wordsOf(
      Chart.toSvg({ data, marks: [Marks.line({ x: 'month', y: 'sales' })] }),
    ),
  ).toEqual([])
  const marks = [Marks.line({ label: own, x: 'month', y: 'sales' })]
  expect(wordsOf(Chart.toSvg({ data, marks }))).toEqual(['Launch'])
})

test('a pattern fills the words of a rule, and its place moves them', () => {
  const words = Label.note(Label.template('Goal {value:$,.1f}'), {
    place: Label.place({ position: [4, 12] }),
  })
  const marks = [
    Marks.bar({ x: 'month', y: 'sales' }),
    Marks.rule({ label: words, y: 6 }),
  ]
  const svg = Chart.toSvg({ data, marks })
  expect(wordsOf(svg)).toEqual(['Goal $6.0'])
  expect(svg).toMatch(/<text x="24"[^>]*>Goal/)
})

test('a text names the largest item alone', () => {
  const marks = [
    Marks.bar({ x: 'month', y: 'sales' }),
    Marks.words({
      at: 'max',
      position: 'top',
      text: { value: 'Best' },
      x: 'month',
      y: 'sales',
    }),
  ]
  const svg = Chart.toSvg({ data, marks })
  expect(wordsOf(svg)).toEqual(['Best'])
})

test('a gradient over the values changes its color at their pixels', () => {
  const red = ['#e5484d', '#e5484d'] as const
  const green = ['#30a46c', '#30a46c'] as const
  const texture = Texture.gradient({
    axis: 'y',
    stops: [
      [0, red],
      [5, red],
      [5, green],
      [10, green],
    ],
  })
  const marks = [
    Marks.bar({ look: Look.create({ texture }), x: 'month', y: 'sales' }),
  ]
  const svg = Chart.toSvg(
    { axes: { y: { domain: [0, 10] } }, data, marks },
    { appearance: 'light' },
  )
  expect(
    [...svg.matchAll(/offset="([^"]*)" stop-color="([^"]*)"/g)].map(
      ([, ...stop]) => stop,
    ),
  ).toEqual([
    ['0', '#30A46C'],
    ['0.5', '#30A46C'],
    ['0.5', '#E5484D'],
    ['1', '#E5484D'],
  ])
})

import {
  bar,
  gradient,
  label,
  line,
  look,
  note,
  place,
  render,
  rule,
  template,
  text,
} from '@wevm/sanguine'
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
  const own = label({
    text: ({ category, row, value }) => `${category} ${row['note']} ${value}`,
  })
  const marks = [bar({ label: own, x: 'month', y: 'sales' })]
  expect(wordsOf(render({ data, marks }))).toEqual([
    'Jan Launch 4',
    'Feb null 9',
  ])
})

test('a mark without a label adds no words, and a function without letters leaves one out', () => {
  const own = label({ text: ({ row }) => (row['note'] as string | null) ?? '' })
  expect(
    wordsOf(render({ data, marks: [line({ x: 'month', y: 'sales' })] })),
  ).toEqual([])
  const marks = [line({ label: own, x: 'month', y: 'sales' })]
  expect(wordsOf(render({ data, marks }))).toEqual(['Launch'])
})

test('a pattern fills the words of a rule, and its place moves them', () => {
  const words = note(template('Goal {value:$,.1f}'), {
    place: place({ position: [4, 12] }),
  })
  const marks = [bar({ x: 'month', y: 'sales' }), rule({ label: words, y: 6 })]
  const svg = render({ data, marks })
  expect(wordsOf(svg)).toEqual(['Goal $6.0'])
  expect(svg).toMatch(/<text x="24"[^>]*>Goal/)
})

test('a text names the largest item alone', () => {
  const marks = [
    bar({ x: 'month', y: 'sales' }),
    text({
      at: 'max',
      position: 'top',
      text: { value: 'Best' },
      x: 'month',
      y: 'sales',
    }),
  ]
  const svg = render({ data, marks })
  expect(wordsOf(svg)).toEqual(['Best'])
})

test('a gradient over the values changes its color at their pixels', () => {
  const red = ['#e5484d', '#e5484d'] as const
  const green = ['#30a46c', '#30a46c'] as const
  const texture = gradient({
    axis: 'y',
    stops: [
      [0, red],
      [5, red],
      [5, green],
      [10, green],
    ],
  })
  const marks = [bar({ look: look({ texture }), x: 'month', y: 'sales' })]
  const svg = render(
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

import { expect, test } from 'vite-plus/test'
import * as Command from '../command.js'
import { convert } from '../recharts/convert.js'
import * as Outline from '../recharts/outline.js'
import * as Recordings from '../recharts/recordings.js'
import * as Shapes from '../recharts/shapes.js'
import * as Still from '../recharts/still.js'

// The largest distance between two marks, in pixels.
const limit = 1

test.each(Recordings.names)(
  'each mark of %s lies where Recharts draws it',
  (name) => {
    for (const chart of Recordings.read(name).charts) {
      const wanted = Shapes.recorded(chart)
      // Some examples draw a second chart without a mark.
      if (wanted.length === 0) continue
      const svg = Command.draw(['-', '--appearance', 'light'], convert(chart))
      const { extra, missed } = Shapes.match(wanted, Shapes.read(svg), limit)
      expect(missed, `${missed.length} of ${wanted.length} shapes`).toEqual([])
      expect(extra, 'shapes without a partner').toBe(0)
    }
  },
)

test('each label of a rectangle stands where Recharts writes it', () => {
  const { height, plot, texts, width } = Still.labels
  const frame = Still.toFrame({ height, plot, width })
  const marks = texts.map(([text]) => ({
    type: 'cell',
    x1: 0,
    x2: 1,
    y1: 0,
    y2: 1,
    label: {
      position: text.replaceAll(
        /[A-Z]/g,
        (letter) => `_${letter.toLowerCase()}`,
      ),
      text,
    },
  }))
  const words = Still.readWords(
    Command.draw(['-', '--appearance', 'light'], { ...frame, marks }),
  )
  expect(texts).toHaveLength(13)
  for (const [text, x, y, anchor] of texts) {
    const found = words.filter(
      (own) => own.text === text && own.anchor === anchor,
    )
    const far = found.map((own) =>
      Math.max(Math.abs(own.x - x), Math.abs(own.y - y)),
    )
    expect(Math.min(...far), text).toBeLessThanOrEqual(limit)
  }
})

test('each symbol has the outline that Recharts draws', () => {
  const { height, symbols, texts, width } = Still.symbols
  const frame = Still.toFrame({
    height,
    plot: { height, width, x: 0, y: 0 },
    width,
  })
  // Recharts gives the area of a symbol, and Sanguine the diameter of a circle
  // with this area.
  const marks = symbols.flatMap(({ name, size, x, y }) => [
    {
      size: 2 * Math.sqrt(size / Math.PI),
      symbol: name,
      type: 'dot',
      x: x / width,
      y: y / height,
    },
    {
      position: 'center',
      text: { value: name },
      type: 'text',
      x: x / width,
      y: 95 / height,
    },
  ])
  const svg = Command.draw(['-', '--appearance', 'light'], { ...frame, marks })
  const outlines = Still.readOutlines(svg)
  expect(outlines).toHaveLength(7)
  for (const [i, { d, name, x, y }] of symbols.entries()) {
    const wanted = Outline.read(d).map(
      ([left, top]) => [left + x, top + y] as const,
    )
    expect(Outline.distance(wanted, outlines[i]!), name).toBeLessThanOrEqual(
      limit,
    )
  }
  const words = Still.readWords(svg)
  for (const [text, x] of texts)
    expect(words.find((own) => own.text === text)?.x).toBeCloseTo(x, 0)
})

test('the recordings hold 2,120 marks or more', () => {
  const charts = Recordings.names.flatMap(
    (name) => Recordings.read(name).charts,
  )
  const count = charts.reduce(
    (sum, chart) => sum + Shapes.recorded(chart).length,
    0,
  )
  expect(count).toBeGreaterThanOrEqual(2_120)
})

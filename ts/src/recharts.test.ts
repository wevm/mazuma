// Compares the places of every mark and of every label with the recordings of
// Recharts.
import { Chart, ChartFile } from '@wevm/sanguine'
import { describe, expect, test } from 'vite-plus/test'
import { render as core } from '../test/oracle.js'
import { convert } from '../test/recharts/convert.js'
import * as Outline from '../test/recharts/outline.js'
import * as Recordings from '../test/recharts/recordings.js'
import * as Round from '../test/recharts/round_charts.js'
import * as RoundShapes from '../test/recharts/round_shapes.js'
import * as Shapes from '../test/recharts/shapes.js'
import * as Still from '../test/recharts/still.js'

/** The largest distance between two marks, in pixels. */
const limit = 1

/**
 * Draws a chart file. It has the bytes of the core too, so both of them pass or
 * fail together.
 */
function draw(file: unknown): string {
  const svg = Chart.toSvg(ChartFile.parse(file as object), {
    appearance: 'light',
  })
  expect(svg).toBe(core(file as never, { appearance: 'light' }))
  return svg
}

test.each(Recordings.names)(
  'each mark of %s lies where Recharts draws it',
  (name) => {
    for (const chart of Recordings.read(name).charts) {
      const wanted = Shapes.recorded(chart)
      // Some examples draw a second chart without a mark.
      if (wanted.length === 0) continue
      const { extra, missed } = Shapes.match(
        wanted,
        Shapes.read(draw(convert(chart))),
        limit,
      )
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
  const words = Still.readWords(draw({ ...frame, marks }))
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
  const { height, symbols, width } = Still.symbols
  const frame = Still.toFrame({
    height,
    plot: { height, width, x: 0, y: 0 },
    width,
  })
  // Recharts gives the area of a symbol, and Sanguine the diameter of a circle
  // with this area.
  const marks = symbols.map(({ name, size, x, y }) => ({
    size: 2 * Math.sqrt(size / Math.PI),
    symbol: name,
    type: 'dot',
    x: x / width,
    y: y / height,
  }))
  const outlines = Still.readOutlines(draw({ ...frame, marks }))
  expect(outlines).toHaveLength(symbols.length)
  for (const [i, { d, name, x, y }] of symbols.entries()) {
    const wanted = Outline.read(d).map(
      ([left, top]) => [left + x, top + y] as const,
    )
    expect(Outline.distance(wanted, outlines[i]!), name).toBeLessThanOrEqual(
      limit,
    )
  }
})

describe.each(Recordings.roundNames)('%s', (name) => {
  test('each mark and each label lies where Recharts draws it', () => {
    for (const recorded of Recordings.readRound(name)) {
      const wanted = RoundShapes.recorded(recorded.shapes)
      const needle = RoundShapes.recordedNeedle(recorded.shapes)
      const drawn = Round.convert(name, recorded).map(draw)
      for (const svg of drawn) {
        const { extra, missed } = RoundShapes.match(
          wanted,
          RoundShapes.read(svg),
          limit,
        )
        expect(missed, `${missed.length} of ${wanted.length} shapes`).toEqual(
          [],
        )
        expect(extra, 'shapes without a partner').toHaveLength(needle ? 1 : 0)
        if (!needle) continue
        // The needle has its own look, and its tip shows the value.
        const [tip] = needle.slice(-1)
        const reach = extra[0]!.outline.map((at) =>
          Outline.distance([at], [tip!]),
        )
        expect(Math.min(...reach), 'the tip of the needle').toBeLessThanOrEqual(
          limit,
        )
      }
      const words = drawn.flatMap(RoundShapes.readWords)
      const lost = RoundShapes.recordedWords(recorded.shapes).filter(
        (word) => !(RoundShapes.nearestWord(word, words) <= limit),
      )
      expect(lost.map(({ text }) => text)).toEqual([])
    }
  })
})

test.each(['TreeMap__BundleSizeTreemap', 'TreeMap__NestedTreemap'])(
  'an open branch of %s has the marks that a click in Recharts shows',
  (name) => {
    const [recorded] = Recordings.readRound(name)
    const [chart] = Round.convert(name, recorded!)
    const root = recorded!.data[0] as {
      readonly children?: readonly { readonly name: string }[] | undefined
    }
    const branches =
      root.children ??
      (recorded!.data[0] as readonly { readonly name: string }[])
    for (const click of recorded!.clicks ?? []) {
      const place = branches.findIndex((branch) => branch.name === click.crumbs)
      expect(place).toBeGreaterThanOrEqual(0)
      const found = RoundShapes.read(draw(Round.openBranch(chart!, place)))
      const wanted = RoundShapes.recorded(click.shapes)
      const { extra, missed } = RoundShapes.match(wanted, found, limit)
      expect([missed, extra], click.crumbs ?? '').toEqual([[], []])
    }
  },
)

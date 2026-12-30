import { describe, expect, test } from 'vitest'
import * as Command from '../../test/command.js'
import * as Outline from '../../test/recharts/outline.js'
import * as Recordings from '../../test/recharts/recordings.js'
import * as Charts from '../../test/recharts/round_charts.js'
import * as Shapes from '../../test/recharts/round_shapes.js'

// The largest distance between two marks, in pixels.
const limit = 1

const draw = (chart: unknown) => Command.draw(['-', '--appearance', 'light'], chart)

describe.each(Recordings.roundNames)('%s', (name) => {
  const recordings = Recordings.readRound(name)

  test('each mark lies where Recharts draws it', () => {
    for (const recorded of recordings) {
      const wanted = Shapes.recorded(recorded.shapes)
      const needle = Shapes.recordedNeedle(recorded.shapes)
      for (const chart of Charts.convert(name, recorded)) {
        const { extra, missed } = Shapes.match(wanted, Shapes.read(draw(chart)), limit)
        expect(missed, `${missed.length} of ${wanted.length} shapes`).toEqual([])
        expect(extra, 'shapes without a partner').toHaveLength(needle ? 1 : 0)
        if (!needle) continue

        // The needle has its own look, and its tip shows the value.
        const [tip] = needle.slice(-1)
        const outline = extra[0]!.outline
        const reach = Math.min(...outline.map((at) => Outline.distance([at], [tip!])))
        expect(reach, 'the tip of the needle').toBeLessThanOrEqual(limit)
      }
    }
  })

  test('each label of a mark lies where Recharts writes it', () => {
    for (const recorded of recordings) {
      const drawn = Charts.convert(name, recorded).flatMap((chart) => Shapes.readWords(draw(chart)))
      const missed = Shapes.recordedWords(recorded.shapes)
        .filter((word) => !(Shapes.nearestWord(word, drawn) <= limit))
        .map((word) => word.text)
      // One label of this example has a place in pixels, and the format has no such place.
      const known = name === 'Label__LabelFunnelPositions' ? ['custom'] : []
      expect(missed).toEqual(known)
    }
  })
})

test.each(['TreeMap__BundleSizeTreemap', 'TreeMap__NestedTreemap'])(
  'an open branch of %s has the marks that a click in Recharts shows',
  (name) => {
    const [recorded] = Recordings.readRound(name)
    const [chart] = Charts.convert(name, recorded!)
    const root = recorded!.data[0] as { readonly children?: readonly { readonly name: string }[] }
    const branches = root.children ?? (recorded!.data[0] as readonly { readonly name: string }[])
    for (const click of recorded!.clicks ?? []) {
      const place = branches.findIndex((branch) => branch.name === click.crumbs)
      expect(place).toBeGreaterThanOrEqual(0)
      const svg = draw(Charts.openBranch(chart!, place))
      const { extra, missed } = Shapes.match(Shapes.recorded(click.shapes), Shapes.read(svg), limit)
      expect(missed, click.crumbs ?? '').toEqual([])
      expect(extra, click.crumbs ?? '').toEqual([])
    }
  },
)

test('the recordings hold 31 examples with 400 marks or more', () => {
  const charts = Recordings.roundNames.flatMap(Recordings.readRound)
  expect(Recordings.roundNames).toHaveLength(31)
  const count = charts.reduce((sum, chart) => sum + Shapes.recorded(chart.shapes).length, 0)
  expect(count).toBeGreaterThanOrEqual(400)
})

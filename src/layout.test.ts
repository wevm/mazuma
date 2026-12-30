import { expect, test } from 'vitest'
import * as Command from '../test/command.js'
import { convert } from '../test/recharts/convert.js'
import * as Recordings from '../test/recharts/recordings.js'
import * as Shapes from '../test/recharts/shapes.js'

// The largest distance between two marks, in pixels.
const limit = 1

// The number of shapes that stay in another place.
const known: Readonly<Record<string, number>> = {
  // A rule on a name lies in the middle, never at the start or the end of its band.
  ReferenceLine__ReferenceLinePositionExample: 2,
}

test.each(Recordings.names)('each mark of %s lies where Recharts draws it', (name) => {
  for (const chart of Recordings.read(name).charts) {
    const wanted = Shapes.recorded(chart)
    // Some examples draw a second chart without a mark.
    if (wanted.length === 0) continue
    const svg = Command.draw(['-', '--appearance', 'light'], convert(chart))
    const { extra, missed } = Shapes.match(wanted, Shapes.read(svg), limit)
    expect(missed, `${missed.length} of ${wanted.length} shapes`).toHaveLength(known[name] ?? 0)
    expect(extra, 'shapes without a partner').toBe(known[name] ?? 0)
  }
})

test('the recordings hold 2,086 marks or more', () => {
  const charts = Recordings.names.flatMap((name) => Recordings.read(name).charts)
  const count = charts.reduce((sum, chart) => sum + Shapes.recorded(chart).length, 0)
  expect(count).toBeGreaterThanOrEqual(2_086)
})

// Compares each frame of the examples of Recharts that move with the frames of this package.

import * as Sanguine from '@wevm/sanguine'
import { describe, expect, test } from 'vite-plus/test'
import * as Page from '../test/browser/motion.js'
import * as Reader from '../test/browser/reader.js'
import * as Moves from '../test/recharts/moves.js'
import * as Outline from '../test/recharts/outline.js'

/** The largest distance between two shapes, in pixels. */
const limit = 1

type Plot = Moves.Recording['charts'][number]['plot']

/** Compares one frame with the recording. */
function check(
  host: Element,
  plot: Plot,
  frame: Moves.Frame,
  where: string,
  isBetween: boolean,
) {
  // Recharts makes a new curve through the rows for each frame, and Sanguine moves the old curve.
  // The two lines have the same rows, and they lie 1.8 pixels apart between them.
  const rows = frame.shapes.filter(({ kind }) => kind === 'point')
  if (isBetween && rows.length > 0) {
    const [line] = Moves.found(Page.pictureIn(host))
    const far = rows.map(({ at }) =>
      Outline.reach([at![0]!, at![1]!], line!.outline),
    )
    expect(Math.max(...far), where).toBeLessThanOrEqual(limit)
    return
  }
  const { extra, pairs } = Moves.compare(
    Moves.cut(Moves.wanted(frame.shapes), plot),
    Moves.cut(Page.found(Page.pictureIn(host)), plot),
  )
  const far = pairs.filter(
    ({ distance, opacity }) => !(distance <= limit && opacity <= 0.02),
  )
  expect(far, `${where}, ${pairs.length} shapes`).toEqual([])
  expect(extra, `${where}, shapes without a partner`).toBe(0)
}

/** Adds an element with the width of a chart. */
function addHost({ width }: Sanguine.Chart): HTMLElement {
  const host = Reader.addElement()
  host.style.width = `${width}px`
  return host
}

// One example has a test of its own, because the page scrolls, and another one moves with CSS alone.
const isKnown = (name: string) =>
  !/Scroll|Width/.test(name) &&
  ('dot' in Sanguine || !name.startsWith('Scatter'))
const names = Moves.recordings.map(({ name }) => name).filter(isKnown)

describe('the recorded motions', () => {
  // The test compares each shape in each frame. This takes long on a busy computer.
  test.each(names)('%s moves as in Recharts', { timeout: 60_000 }, (name) => {
    const recording = Moves.recordings.find((own) => own.name === name)!
    const charts = Moves.toCharts(recording).map(Page.fromExample)
    const time = Moves.drive()
    Reader.onClose(time.stop)
    const options = Page.toOptions(Moves.examples[name]!.motion)
    const { host, view } = Page.show(charts[0]!, options, addHost(charts[0]!))
    for (const [i, run] of recording.runs.entries()) {
      if (i > 0) view.update(charts[i]!)
      for (const frame of run.frames) {
        time.at(i * 1e5 + frame.ms!)
        const [{ share } = {}] = frame.shapes
        const window = host.querySelector<SVGRectElement>('clipPath>rect')
        if (share !== undefined && window) {
          // The line of Recharts grows along its length, and the one of Sanguine along its axis.
          const { width } = recording.charts[0]!.plot
          expect(window.width.baseVal.value / (width + 12)).toBeCloseTo(
            share,
            3,
          )
        }
        const isBetween = i > 0 && frame.ms! > 0 && frame.ms! < run.duration
        check(
          host,
          recording.charts[0]!.plot,
          frame,
          `${run.name} at ${frame.ms} ms`,
          isBetween,
        )
      }
    }
  })

  test('bars grow with the scroll of the page as in ScrollAnimateBarChart', async () => {
    const recording = Moves.recordings.find(({ name }) =>
      name.endsWith('ScrollAnimateBarChart'),
    )!
    const chart = Page.fromExample(Moves.toCharts(recording)[0]!)
    const host = addHost(chart)
    host.style.marginBottom = '2000px'
    const finish = 1000
    Page.show(
      chart,
      { clock: Moves.fromScroll(finish), curve: Sanguine.ease },
      host,
    )
    for (const frame of recording.runs[0]!.frames) {
      const event = new Promise((resolve) => {
        window.addEventListener('scroll', resolve, { once: true })
      })
      const top = Math.round(frame.share! * finish)
      const isSame = window.scrollY === top
      window.scrollTo(0, top)
      if (!isSame) await event
      check(
        host,
        recording.charts[0]!.plot,
        frame,
        `the page at ${top} pixels`,
        false,
      )
    }
  })
})

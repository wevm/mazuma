// Compares each frame of the examples of Recharts that move with the frames of
// this package.
import * as Mazuma from 'mazuma'
import { describe, expect, test } from 'vite-plus/test'
import { commands } from 'vite-plus/test/browser'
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
  // Recharts makes a new curve through the rows for each frame, and Mazuma
  // moves the old curve. The two lines have the same rows, and they lie 1.8
  // pixels apart between them.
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
function addHost({ width }: Mazuma.Chart.Chart): HTMLElement {
  const host = Reader.addElement()
  host.style.width = `${width}px`
  return host
}

// Two examples have a test of their own: the page scrolls in one, and the other
// one moves with CSS alone.
const isKnown = (name: string) => !/Scroll|Width/.test(name)
const names = Moves.recordings.map(({ name }) => name).filter(isKnown)

describe('the recorded motions', () => {
  // The test compares each shape in each frame. This takes long on a busy
  // computer.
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
          // The line of Recharts grows along its length, and the one of
          // Mazuma along its axis.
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
      { clock: Moves.fromScroll(finish), ease: Mazuma.Ease.ease },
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

  test('the bar below the pointer opens with a transition as in AnimatedBarWidthExample', async () => {
    const recording = Moves.recordings.find(({ name }) =>
      name.endsWith('AnimatedBarWidthExample'),
    )!
    const [enter, ...hovers] = recording.runs
    const [chart] = Moves.toCharts(recording).map(Page.fromExample)
    // The application styles its own shapes, and the library never names the
    // property that moves.
    const style = document.createElement('style')
    style.textContent = `.column{transform:scaleX(.2);transform-box:fill-box;
      transition:transform .2s ease-out}.column.open{transform:none}`
    document.head.append(style)
    Reader.onClose(() => style.remove())
    const host = addHost(chart!)
    const columns = () => [
      ...Page.pictureIn(host).querySelectorAll<SVGRectElement>('.column'),
    ]
    const onHover = (active?: Mazuma.Chart.Active) => {
      for (const [i, column] of columns().entries())
        column.classList.toggle('open', i === active?.item.row)
    }
    const marks = chart!.marks.map((mark) =>
      Mazuma.Marks.shaped(mark, ({ colors, height, width, x, y }) => [
        'rect',
        { class: 'column', fill: colors, height, width, x, y },
      ]),
    )
    const time = Moves.drive()
    Reader.onClose(time.stop)
    Page.show(
      { ...chart!, marks },
      { ease: Mazuma.Ease.ease, enter: 0.4 },
      host,
      [Mazuma.Parts.panel(), Mazuma.Parts.events({ onHover })],
    )
    for (const frame of enter!.frames) {
      time.at(frame.ms!)
      const where = `enter at ${frame.ms} ms`
      check(host, recording.charts[0]!.plot, frame, where, false)
    }
    time.at(1e4)

    const scaleOf = (x: number) => {
      const own = columns().find(
        (own) => Math.abs(own.x.baseVal.value - x) < 1,
      )!
      return new DOMMatrix(getComputedStyle(own).transform).a
    }
    for (const [i, run] of hovers.entries()) {
      const at = (
        [
          [205, 200],
          [425, 200],
          [5, 700],
        ] as const
      )[i]!
      await commands.mouse('main>div', [['move', ...at]])
      const open = () => columns().filter((own) => own.matches('.open')).length
      await expect.poll(open).toBe(i < 2 ? 1 : 0)
      const moving = columns().flatMap((own) => own.getAnimations())
      expect(moving).toHaveLength(i === 1 ? 2 : 1)
      for (const animation of moving) animation.pause()
      for (const frame of run.frames) {
        for (const animation of moving) animation.currentTime = frame.ms!
        for (const { rect, scale = 1 } of frame.shapes) {
          const own = scaleOf(rect![0]!)
          // Recharts closes a bar at once. The one of this test closes on the
          // same way back.
          const isClosing =
            scale === 0.2 && own > 0.2 && frame.ms! < run.duration
          if (!isClosing)
            expect(own * rect![2]!).toBeCloseTo(scale * rect![2]!, 0)
        }
      }
      for (const animation of moving) animation.finish()
    }
  })
})

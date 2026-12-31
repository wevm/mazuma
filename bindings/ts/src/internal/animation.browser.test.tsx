import { mount } from '@wevm/sanguine'
import { describe, expect, test } from 'vitest'
import { commands } from 'vitest/browser'
import * as Motion from '../../../../test/browser/motion.js'
import * as Reader from '../../../../test/browser/reader.js'
import { Columns } from '../../../../test/react/columns.js'
import * as Moves from '../../../../test/recharts/moves.js'
import * as Outline from '../../../../test/recharts/outline.js'

/** The largest distance between two shapes, in pixels. */
const limit = 1

type Plot = Moves.Recording['charts'][number]['plot']

/** Compares one frame with the recording. */
function check(host: Element, plot: Plot, frame: Moves.Frame, where: string, isBetween: boolean) {
  // Recharts makes a new curve through the rows for each frame, and Sanguine moves the old curve.
  // The two lines have the same rows, and they lie 1.8 pixels apart between them.
  const rows = frame.shapes.filter(({ kind }) => kind === 'point')
  if (isBetween && rows.length > 0) {
    const [line] = Moves.found(Motion.pictureIn(host))
    const far = rows.map(({ at }) => Outline.reach([at![0]!, at![1]!], line!.outline))
    expect(Math.max(...far), where).toBeLessThanOrEqual(limit)
    return
  }
  const { extra, pairs } = Moves.compare(
    Moves.cut(Moves.wanted(frame.shapes), plot),
    Moves.cut(Moves.found(Motion.pictureIn(host)), plot),
  )
  const far = pairs.filter(({ distance, opacity }) => !(distance <= limit && opacity <= 0.02))
  expect(far, `${where}, ${pairs.length} shapes`).toEqual([])
  expect(extra, `${where}, shapes without a partner`).toBe(0)
}

describe('the recorded motions', () => {
  const all = Moves.recordings.map(({ name }) => name)
  const names = all.filter((name) => !/Width|Scroll/.test(name))
  // The test compares each shape in each frame. This takes long on a busy computer.
  test.each(names)('%s moves as in Recharts', { timeout: 60_000 }, async (name) => {
    const recording = Moves.recordings.find((own) => own.name === name)!
    const charts = Moves.toCharts(recording)
    const { motion } = Moves.examples[name]!
    const host = Reader.addElement()
    const time = Moves.drive()
    Reader.onClose(time.stop)
    const chart = mount(host, charts[0]!, { motion })
    Reader.onClose(chart.destroy)
    await chart.ready
    for (const [i, run] of recording.runs.entries()) {
      if (i > 0) await chart.update(charts[i]!)
      for (const frame of run.frames) {
        time.at(i * 1e5 + frame.ms!)
        const [{ share } = {}] = frame.shapes
        if (share !== undefined) {
          // The line of Recharts grows along its length, and the one of Sanguine along its axis.
          const window = host.querySelector<SVGRectElement>('clipPath>rect')!.width.baseVal.value
          expect(window / (recording.charts[0]!.plot.width + 12)).toBeCloseTo(share, 3)
        }
        const isBetween = i > 0 && frame.ms! > 0 && frame.ms! < run.duration
        check(host, recording.charts[0]!.plot, frame, `${run.name} at ${frame.ms} ms`, isBetween)
      }
    }
  })
})

describe('the recorded motions of a page', () => {
  const read = (name: string) => Moves.recordings.find((own) => own.name.endsWith(name))!

  test('bars grow with the scroll of the page as in ScrollAnimateBarChart', async () => {
    const recording = read('ScrollAnimateBarChart')
    const host = Reader.addElement()
    host.style.marginBottom = '2000px'
    const finish = 1000
    const chart = mount(host, Moves.toCharts(recording)[0]!, {
      motion: { clock: Moves.fromScroll(finish), curve: 'ease' },
    })
    Reader.onClose(chart.destroy)
    await chart.ready
    for (const frame of recording.runs[0]!.frames) {
      const event = new Promise((resolve) => {
        window.addEventListener('scroll', resolve, { once: true })
      })
      const top = Math.round(frame.share! * finish)
      const isSame = window.scrollY === top
      window.scrollTo(0, top)
      if (!isSame) await event
      check(host, recording.charts[0]!.plot, frame, `the page at ${top} pixels`, false)
    }
  })

  test('the bar below the pointer opens as in AnimatedBarWidthExample', async () => {
    const recording = read('AnimatedBarWidthExample')
    const [enter, ...hovers] = recording.runs
    const time = Moves.drive()
    Reader.onClose(time.stop)
    await Reader.render(<Columns chart={Moves.toCharts(recording)[0]!} />)
    const columns = () => [...document.querySelectorAll<SVGRectElement>('.column')]
    await expect.poll(() => columns().length).toBe(15)
    const host = document.querySelector('main')!
    for (const frame of enter!.frames) {
      time.at(frame.ms!)
      await Promise.resolve()
      const shapes = frame.shapes.filter(({ scale }) => scale)
      const where = `enter at ${frame.ms} ms`
      check(host, recording.charts[0]!.plot, { ...frame, shapes }, where, false)
    }

    const scaleOf = (x: number) => {
      const column = columns().find((own) => Math.abs(own.x.baseVal.value - x) < 1)!
      return new DOMMatrix(getComputedStyle(column).transform).a
    }
    const places = [205, 425, undefined]
    for (const [i, run] of hovers.entries()) {
      const place = places[i]
      if (place) await Reader.point(place / 700, 200 / 433)
      else await commands.mouse('.sanguine', [['move', 5, 700]])
      const opened = () => columns().filter((column) => !column.style.transform)
      await expect.poll(() => opened().length).toBe(place ? 1 : 0)
      const moving = document.getAnimations()
      expect(moving.length).toBe(i === 1 ? 2 : 1)
      for (const animation of moving) animation.pause()
      for (const frame of run.frames) {
        for (const animation of moving) animation.currentTime = frame.ms!
        for (const { rect, scale = 1 } of frame.shapes) {
          const own = scaleOf(rect![0]!)
          // Recharts closes a bar at once. The one of this test closes on the same way back.
          const isClosing = scale === 0.2 && own > 0.2 && frame.ms! < run.duration
          if (!isClosing) expect(own * rect![2]!).toBeCloseTo(scale * rect![2]!, 0)
        }
      }
      for (const animation of moving) animation.finish()
    }
  })
})

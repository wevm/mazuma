// Moves charts in a page, and reads what their frames show.
import * as Sanguine from '@wevm/sanguine'
import { Chart, ChartFile, Motion, Tooltip } from '@wevm/sanguine'
import type { Chart as File } from '../file.js'
import * as Moves from '../recharts/moves.js'
import { kinds as all } from './changes.js'
import type { Row } from './changes.js'
import * as Reader from './reader.js'

/** Turns rows into a chart of each kind that this package draws. */
export const kinds: Readonly<
  Record<string, (rows: readonly Row[]) => Chart.Chart>
> = {
  ...Object.fromEntries(
    [
      'areas',
      'bars',
      'flow',
      'funnel',
      'gauge',
      'groups',
      'level',
      'mixed',
      'pie',
      'radar',
      'rings',
      'rose',
      'round',
      'step',
      'sunburst',
      'time',
      'treemap',
      'circles',
      'heat',
    ].map((name) => [
      name,
      (rows: readonly Row[]) => ChartFile.parse(all[name]!(rows)),
    ]),
  ),
  shape: (data) => {
    const by = ({
      height,
      width,
      x,
      y,
    }: Sanguine.Mark.Drawn): Sanguine.Scene.Shape => {
      const [cx, cy] = [x + width / 2, y + height / 2]
      return ['ellipse', { cx, cy, rx: 4, ry: height / 2 }]
    }
    return {
      data,
      marks: [
        Sanguine.Mark.shaped(
          Sanguine.Bar.create({ x: 'name', y: 'value' }),
          by,
        ),
      ],
    }
  },
  line: (data) => {
    const own: File = {
      data,
      marks: [{ points: true, type: 'line', x: 'name', y: ['value', 'other'] }],
    }
    return ChartFile.parse(own)
  },
}

/** Returns the picture, also the one that a chart leaves at its end. */
export const pictureIn = (host: Element) =>
  host.querySelector<SVGSVGElement>(':scope>svg,:scope>div>svg:last-child')!

/** Shows a chart that moves, and collects what it says about its motion. */
export function show(
  chart: Chart.Chart,
  options: Motion.create.Options = {},
  host = Reader.addElement(),
  others: readonly Sanguine.Chart.Part[] = [Tooltip.create()],
) {
  const events: Motion.Moving[] = []
  const onMotion = (moving: Motion.Moving) => void events.push(moving)
  const parts = [...others, Motion.create({ ...options, onMotion })]
  const view = Chart.mount(host, { ...chart, parts })
  Reader.onClose(view.destroy)
  return { events, host, isMoving: () => !!events.at(-1)?.isMoving, view }
}

/**
 * Shows a chart whose time stands still between two calls. `at` draws the frame
 * at a number of milliseconds after the last change.
 */
export function pause(
  chart: Chart.Chart,
  options?: Motion.create.Options,
  others?: readonly Sanguine.Chart.Part[],
) {
  const time = Moves.drive()
  Reader.onClose(time.stop)
  let start = 0
  const own = show(chart, options, undefined, others)
  time.at(start)
  return {
    ...own,
    at: (milliseconds: number) => time.at(start + milliseconds),
    /** Draws new data after a number of milliseconds of the last motion. */
    update(next: Chart.Chart, after = 1e4) {
      start += after
      time.at(start)
      const before = pictureIn(own.host).cloneNode(true) as SVGSVGElement
      own.view.update(next)
      // The first frame starts the time.
      time.at(start)
      return before
    },
  }
}

/**
 * Returns the picture of a chart that never moved, at the width of an element.
 */
export function draw(host: HTMLElement, chart: Chart.Chart): string {
  const element = document.createElement('div')
  element.style.cssText = `position:absolute;visibility:hidden;width:${host.clientWidth}px`
  document.body.append(element)
  const still = Chart.mount(element, { ...chart, parts: [Tooltip.create()] })
  const picture = pictureIn(element).outerHTML
  still.destroy()
  element.remove()
  return picture
}

/**
 * Returns the marks outside of the card, and the attributes that are no
 * numbers.
 */
export function faults(host: Element): readonly string[] {
  const svg = pictureIn(host)
  const [width, height] = ['width', 'height'].map((name) =>
    Number(svg.getAttribute(name)),
  )
  const slack = 1
  return [...svg.querySelectorAll<SVGGraphicsElement>('*')].flatMap(
    (element) => {
      if (element.closest('defs')) return []
      const text = (element.cloneNode() as Element).outerHTML
      if (/NaN|Infinity|undefined|\de-/.test(text)) return [text]
      if (!/^(circle|path|rect)$/.test(element.tagName)) return []
      // A mark past the end of its axis has an area that cuts it, and a mark
      // can fade on its way.
      if (
        element.closest('[clip-path],clipPath') ||
        element.style.opacity !== ''
      )
        return []
      if (element.ownerSVGElement !== svg) return []
      const box = element.getBBox()
      const isInside =
        box.x >= -slack &&
        box.x + box.width <= width! + slack &&
        box.y >= -slack &&
        box.y + box.height <= height! + slack
      return isInside ? [] : [text]
    },
  )
}

/** Returns the options of an example, with functions in place of names. */
export function toOptions({
  curve,
  enter,
  key,
  update,
}: Moves.Motion): Motion.create.Options {
  const linear = (time: number) => time
  return {
    curve: curve === 'linear' ? linear : Sanguine.Ease.ease,
    enter,
    key: key as Motion.create.Options['key'],
    morph: Sanguine.Morph.lines,
    turn: Sanguine.Morph.round,
    update,
  }
}

/**
 * Makes a chart of an example of Recharts. A function of a mark wraps it here.
 */
export function fromExample({ marks, ...file }: File): Chart.Chart {
  type Own = Record<string, unknown> & {
    motion?: never | undefined
    shape?: unknown
  }
  const all = marks.map((mark) => {
    const { motion, shape, ...own } = mark as unknown as Own
    const {
      marks: [first],
      ...chart
    } = ChartFile.parse({ ...file, marks: [own] })
    // One example makes its line visible while it enters.
    const fade = ({
      isEntry,
      progress,
      to,
    }: Sanguine.Mark.Moment<Sanguine.Mark.Moved.Line>) =>
      isEntry && to ? { ...to, opacity: progress } : undefined
    const move = motion ?? (shape ? (fade as never) : undefined)
    return { chart, mark: move ? Sanguine.Mark.moved(first!, move) : first! }
  })
  return { ...all[0]!.chart, marks: all.map(({ mark }) => mark) }
}

/**
 * Returns the marks of a picture. A style holds the opacity of a shape on its
 * way.
 */
export function found(svg: Element): ReturnType<typeof Moves.found> {
  const copy = svg.cloneNode(true) as Element
  for (const element of copy.querySelectorAll<SVGElement>('[style]')) {
    const { opacity } = element.style
    if (opacity) element.setAttribute('opacity', opacity)
  }
  return Moves.found(copy)
}

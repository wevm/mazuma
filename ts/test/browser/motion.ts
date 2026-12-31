// Moves charts in a page, and reads what their frames show.

import * as Sanguine from '@wevm/sanguine'
import { type Chart, motion, mount, type Moving, tooltip } from '@wevm/sanguine'
import { fromJson } from '@wevm/sanguine/json'
import type { Chart as File } from '../file.js'
import * as Moves from '../recharts/moves.js'
import { kinds as all, type Row } from './changes.js'
import * as Reader from './reader.js'

/** Turns rows into a chart of each kind that this package draws. */
export const kinds: Readonly<Record<string, (rows: readonly Row[]) => Chart>> =
  {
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
        ...('dot' in Sanguine ? ['circles', 'heat'] : []),
      ].map((name) => [
        name,
        (rows: readonly Row[]) => fromJson(all[name]!(rows)),
      ]),
    ),
    shape: (data) => {
      const by = ({ height, width, x, y }: Sanguine.Drawn): Sanguine.Shape => {
        const [cx, cy] = [x + width / 2, y + height / 2]
        return ['ellipse', { cx, cy, rx: 4, ry: height / 2 }]
      }
      return {
        data,
        marks: [Sanguine.shaped(Sanguine.bar({ x: 'name', y: 'value' }), by)],
      }
    },
    line: (data) => {
      const own: File = {
        data,
        marks: [
          { points: true, type: 'line', x: 'name', y: ['value', 'other'] },
        ],
      }
      return fromJson(own)
    },
  }

export const pictureIn = (host: Element) =>
  host.querySelector<SVGSVGElement>(':scope>div>svg:last-child')!

/** Shows a chart that moves, and collects what it says about its motion. */
export function show(
  chart: Chart,
  options: motion.Options = {},
  host = Reader.addElement(),
  others: readonly Sanguine.Part[] = [tooltip()],
) {
  const events: Moving[] = []
  const onMotion = (moving: Moving) => void events.push(moving)
  const parts = [...others, motion({ ...options, onMotion })]
  const view = mount(host, { ...chart, parts })
  Reader.onClose(view.destroy)
  return { events, host, isMoving: () => !!events.at(-1)?.isMoving, view }
}

/**
 * Shows a chart whose time stands still between two calls. `at` draws the frame at a number of
 * milliseconds after the last change.
 */
export function pause(
  chart: Chart,
  options?: motion.Options,
  others?: readonly Sanguine.Part[],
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
    update(next: Chart, after = 1e4) {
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

/** Returns the picture of a chart that never moved, at the width of an element. */
export function draw(host: HTMLElement, chart: Chart): string {
  const element = document.createElement('div')
  element.style.cssText = `position:absolute;visibility:hidden;width:${host.clientWidth}px`
  document.body.append(element)
  const still = mount(element, { ...chart, parts: [tooltip()] })
  const picture = pictureIn(element).outerHTML
  still.destroy()
  element.remove()
  return picture
}

/** Returns the marks outside of the card, and the attributes that are no numbers. */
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
      // A mark past the end of its axis has an area that cuts it, and a mark can fade on its way.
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
}: Moves.Motion): motion.Options {
  const linear = (time: number) => time
  return {
    curve: curve === 'linear' ? linear : Sanguine.ease,
    enter,
    key: key as motion.Options['key'],
    morph: Sanguine.morph,
    turn: Sanguine.turn,
    update,
  }
}

/** Makes a chart of an example of Recharts. A function of a mark wraps it here. */
export function fromExample({ marks, ...file }: File): Chart {
  type Own = Record<string, unknown> & { motion?: never; shape?: unknown }
  const all = marks.map((mark) => {
    const { motion, shape, ...own } = mark as unknown as Own
    const {
      marks: [first],
      ...chart
    } = fromJson({ ...file, marks: [own] })
    // One example makes its line visible while it enters.
    const fade = ({
      isEntry,
      progress,
      to,
    }: Sanguine.Moment<Sanguine.Moved.Line>) =>
      isEntry && to ? { ...to, opacity: progress } : undefined
    const move = motion ?? (shape ? (fade as never) : undefined)
    return { chart, mark: move ? Sanguine.moved(first!, move) : first! }
  })
  return { ...all[0]!.chart, marks: all.map(({ mark }) => mark) }
}

/** Returns the marks of a picture. A style holds the opacity of a shape on its way. */
export function found(svg: Element): ReturnType<typeof Moves.found> {
  const copy = svg.cloneNode(true) as Element
  for (const element of copy.querySelectorAll<SVGElement>('[style]')) {
    const { opacity } = element.style
    if (opacity) element.setAttribute('opacity', opacity)
  }
  return Moves.found(copy)
}

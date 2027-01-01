/// <reference types="vite/client" />
// Shows the examples of Recharts that move, with the same data, plot, duration,
// and easing.
import type { Motion as Motion_ } from '@wevm/sanguine'
import type { Chart } from '../file.js'
import * as Convert from './convert.js'
import type { Drawn, Moment, Moved, Point } from './drawn.js'
import * as Outline from './outline.js'
import * as Round from './round_charts.js'

/**
 * A shape at one moment. A bar has `rect`, a dot has `at`, and the others have
 * an outline.
 */
export type Shape = {
  readonly at?: readonly number[] | undefined
  readonly d?: string | undefined
  readonly kind: string
  readonly opacity?: number | undefined
  readonly rect?: readonly number[] | undefined
  /** The width that CSS gives the shape, as a share of its own width. */
  readonly scale?: number | undefined
  /** The visible share of a line that enters. */
  readonly share?: number | undefined
}

export type Frame = {
  readonly ms?: number | undefined
  readonly shapes: readonly Shape[]
  /** The place of the page as a share of the way to scroll. */
  readonly share?: number | undefined
}

export type Recording = {
  readonly charts: readonly Convert.Chart[]
  readonly name: string
  /** `duration` is the time that the example sets, in milliseconds. */
  readonly runs: readonly {
    readonly duration: number
    readonly frames: readonly Frame[]
    readonly name: string
  }[]
}

type Marks = Record<string, unknown>[]

/** The options of a motion, with the names of the curves. */
export type Motion = {
  readonly curve?: 'ease' | 'linear' | undefined
  readonly enter?: number | undefined
  readonly key?: (() => string) | undefined
  readonly update?: number | undefined
}

type Example = {
  /** Adds what the example does to its marks. */
  readonly dress?: ((marks: Marks) => void) | undefined
  readonly motion: Motion
}

const mix = (from: number, to: number, share: number) =>
  from + (to - from) * share

const files = import.meta.glob<Recording>('./motion/*.json', {
  eager: true,
  import: 'default',
})

export const recordings = Object.values(files)

/**
 * Returns the charts of a recording as an application writes them for Sanguine.
 */
export function toCharts(recording: Recording): readonly Chart[] {
  const { dress } = examples[recording.name]!
  return recording.charts.map((recorded) => {
    const isRadar = recorded.marks[0]?.kind === 'radar'
    const chart = isRadar ? toRadar(recorded) : Convert.convert(recorded)
    const marks = chart['marks'] as Marks
    // The axis of one example counts the rows, and the example matches them by
    // their label.
    for (const { data, type } of marks)
      if (type === 'bar')
        for (const [i, row] of (data as Record<string, unknown>[]).entries())
          row['at'] = recorded.data[i]!['label']
    dress?.(marks)
    return chart as unknown as Chart
  })
}

/** An area between two values around a circle. */
function toRadar(recorded: Convert.Chart): Record<string, unknown> {
  const data = recorded.data.map(({ range, subject }) => {
    const [from, to] = range as unknown as readonly [number, number]
    return { from, subject, to }
  })
  const { height, width, x, y } = recorded.plot
  const plot = [x, y, width, height]
  const own = { ...recorded, data: [data], plot } as unknown as Round.Recorded
  return {
    ...Round.frame(own),
    axes: {
      x: { hidden: true },
      y: { domain: [0, 150], grid: false, hidden: true },
    },
    coordinates: Round.polar(own),
    data,
    marks: [
      {
        line: false,
        points: false,
        type: 'area',
        x: 'subject',
        y1: 'from',
        y2: 'to',
      },
    ],
  }
}

/** Moves each point of an outline from the place that `start` returns. */
const grow =
  (start: (moment: Moment, point: Point) => Point) =>
  (moment: Moment): Moved | undefined => {
    const { progress, to } = moment
    if (!to) return undefined
    const points = to.points!.map((point): Point => {
      const [x, y] = start(moment, point)
      return [mix(x, point[0], progress), mix(y, point[1], progress)]
    })
    return { ...to, points }
  }

/** A bar that arrives grows at its place, and one that leaves closes there. */
function growBar({
  from,
  isEntry,
  plot,
  progress,
  to,
}: Moment): Moved | undefined {
  if (isEntry || (from && to)) return undefined
  const bar = (to ?? from)!
  const height = bar.height * (to ? progress : 1 - progress)
  return { ...bar, height, y: plot.y + plot.height - height }
}

/** All bars go to the left. */
function swipe({ from, progress, to }: Moment): Moved {
  const bar = (to ?? from)!
  if (!to) return { ...bar, x: bar.x - bar.width * 2 * progress }
  return { ...bar, x: mix(from?.x ?? bar.x + bar.width * 2, bar.x, progress) }
}

type Dot = Moment

const fade = ({ from, progress, to }: Dot) => [
  ...(from ? [{ ...from, opacity: 1 - progress }] : []),
  ...(to ? [{ ...to, opacity: progress }] : []),
]

function stagger({ count, from, index, progress, to }: Dot) {
  const share = (delay: number) =>
    Math.max(0, Math.min(1, (progress - delay) / (1 - delay)))
  const back = (count - 1 - index) / count
  return [
    ...(from ? [{ ...from, opacity: 1 - share(back) }] : []),
    ...(to ? [{ ...to, opacity: share(index / count) }] : []),
  ]
}

const pop = ({ from, progress, to }: Dot) => [
  ...(from
    ? [
        {
          ...from,
          diameter: from.diameter * (1 - progress),
          opacity: 1 - progress,
        },
      ]
    : []),
  ...(to
    ? [{ ...to, diameter: to.diameter * progress, opacity: progress }]
    : []),
]

const move = (motion: unknown) => (marks: Marks) => {
  for (const mark of marks) mark['motion'] = motion
}

const ease = (seconds: number): Motion => ({
  curve: 'ease',
  enter: seconds,
  update: seconds,
})

/**
 * Scatter charts have no names, so Recharts pairs their dots in the order of
 * the data.
 */
const scatter: Motion = { ...ease(1.5), curve: 'linear', key: () => '' }

/** What each example sets in its code. */
export const examples: Readonly<Record<string, Example>> = {
  AreaChart__AreaChartCustomAnimation: {
    dress: move(grow(({ plot }, [x]) => [x, plot.y + plot.height])),
    motion: ease(0.9),
  },
  AreaChart__RangeAreaChartCustomAnimation: {
    dress: move(grow(({ plot }, [x]) => [x, plot.y])),
    motion: ease(1.6),
  },
  BarChart__AnimatedBarTimeSeriesExample: {
    dress: move(growBar),
    motion: ease(1.2),
  },
  'BarChart__AnimatedBarTimeSeriesExample.swipe': {
    dress: move(swipe),
    motion: ease(1.2),
  },
  BarChart__AnimatedBarWidthExample: { motion: ease(0.4) },
  BarChart__ScrollAnimateBarChart: { motion: ease(0.4) },
  LineChart__AnimatedTimeSeriesExample: { motion: ease(0.8) },
  LineChart__LineChartCustomShapeExample: {
    dress: (marks) => {
      for (const mark of marks)
        mark['shape'] = ({ d, motion }: Drawn) => {
          const opacity = motion?.isEntry ? motion.progress : 1
          return `<path d="${d}" fill="none" stroke="#8884d8" opacity="${opacity}"/>`
        }
    },
    motion: ease(0.5),
  },
  RadarChart__RangeRadarChartCustomAnimation: {
    dress: move(grow(({ center }) => center)),
    motion: ease(1.6),
  },
  ScatterChart__CustomAnimation: { dress: move(fade), motion: scatter },
  'ScatterChart__CustomAnimation.pop': { dress: move(pop), motion: scatter },
  'ScatterChart__CustomAnimation.staggered': {
    dress: move(stagger),
    motion: scatter,
  },
}

/**
 * Uses the place of the page as the time, as the example with a scrolling page
 * does.
 */
export function fromScroll(
  finish: number,
): NonNullable<Motion_.create.Options['clock']> {
  return (show) => {
    // The time of Recharts starts with the first event, and not at the top of
    // the page.
    let first: number | undefined
    const scroll = () => {
      const share = Math.max(0, Math.min(window.scrollY / finish, 1))
      first ??= share
      show(Math.max(0, share - first))
    }
    window.addEventListener('scroll', scroll)
    return () => window.removeEventListener('scroll', scroll)
  }
}

/** Moves the time of a page, one frame for each call. */
export function drive() {
  const { cancelAnimationFrame, requestAnimationFrame } = window
  const start = performance.now()
  const steps = new Map<number, FrameRequestCallback>()
  let count = 0
  window.requestAnimationFrame = (step) => {
    steps.set(++count, step)
    return count
  }
  window.cancelAnimationFrame = (id) => void steps.delete(id)
  return {
    /** Runs one frame at a time in milliseconds. */
    at(time: number) {
      for (const id of [...steps.keys()]) {
        const step = steps.get(id)
        steps.delete(id)
        step?.(start + time)
      }
    },
    stop: () =>
      Object.assign(window, { cancelAnimationFrame, requestAnimationFrame }),
  }
}

type Found = { readonly opacity: number; readonly outline: Outline.Outline }

/**
 * Returns whether an outline encloses nothing, such as a bar before it grows.
 */
function isFlat(outline: Outline.Outline): boolean {
  const spans = [0, 1].map((axis) => {
    const all = outline.map((point) => point[axis]!)
    return Math.max(...all) - Math.min(...all)
  })
  return Math.min(...spans) < 0.02
}

/**
 * Leaves out the shapes that lie past the ends of the plot. The page cuts them
 * there.
 */
export function cut(
  shapes: readonly Found[],
  { width, x }: Convert.Chart['plot'],
) {
  return shapes.filter(({ outline }) => {
    const all = outline.map(([left]) => left)
    return Math.max(...all) > x && Math.min(...all) < x + width
  })
}

/**
 * Returns what a shape of a recording looks like. A shape that nobody sees
 * counts as absent.
 */
export const wanted = (shapes: readonly Shape[]): readonly Found[] =>
  shapes.flatMap(({ at, d, kind, opacity = 1, rect }) => {
    if (opacity < 0.02 || kind === 'point') return []
    const outline = rect
      ? Outline.rectangle(rect)
      : at
        ? Outline.circle(at)
        : Outline.read(d!)
    const isLine = kind === 'edge' || kind === 'line'
    return !isLine && isFlat(outline) ? [] : [{ opacity, outline }]
  })

/** Returns the marks of a picture. The first rectangle is the card. */
export function found(svg: Element): readonly Found[] {
  return [...svg.querySelectorAll('circle,path,rect')]
    .slice(1)
    .flatMap((element) => {
      if (element.closest('clipPath,defs')) return []
      let opacity = 1
      for (
        let own: Element | null = element;
        own && own !== svg;
        own = own.parentElement
      )
        opacity *= Number(own.getAttribute('opacity') ?? 1)
      if (opacity < 0.02) return []
      const read = (...names: readonly string[]) =>
        names.map((name) => Number(element.getAttribute(name)))
      const outline =
        element.tagName === 'circle'
          ? Outline.circle(read('cx', 'cy', 'r'))
          : element.tagName === 'rect'
            ? Outline.rectangle(read('x', 'y', 'width', 'height'))
            : Outline.read(element.getAttribute('d')!)
      const isLine =
        element.tagName === 'path' && !element.getAttribute('d')!.endsWith('Z')
      return !isLine && isFlat(outline) ? [] : [{ opacity, outline }]
    })
}

/**
 * Pairs the shapes of two pictures. It returns the distance and the opacity
 * that remain.
 */
export function compare(all: readonly Found[], others: readonly Found[]) {
  const free = [...others]
  const pairs = all.map(({ opacity, outline }) => {
    const far = free.map((other) => Outline.distance(outline, other.outline))
    const least = Math.min(...far)
    const [other] = free.splice(far.indexOf(least), 1)
    return {
      distance: least,
      opacity: Math.abs(opacity - (other?.opacity ?? 0)),
    }
  })
  return { extra: free.length, pairs }
}

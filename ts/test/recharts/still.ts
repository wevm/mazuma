// Reads the examples of Recharts that show words or symbols alone.

import * as Outline from './outline.js'
import recorded from './still.json' with { type: 'json' }

type Box = Readonly<Record<'height' | 'width' | 'x' | 'y', number>>
type Words = readonly [text: string, x: number, y: number, anchor: string]

type Symbol = {
  readonly d: string
  readonly name: string
  readonly size: number
  readonly x: number
  readonly y: number
}

/** The words around and inside a rectangle. */
export const labels = recorded.Label__LabelCartesianPositions as unknown as {
  readonly height: number
  readonly plot: Box
  readonly texts: readonly Words[]
  readonly width: number
}

/** The seven symbols with their names. */
export const symbols = recorded.Symbols__SymbolsTypes as unknown as {
  readonly height: number
  readonly symbols: readonly Symbol[]
  readonly texts: readonly Words[]
  readonly width: number
}

/**
 * Returns a chart without axes whose plot runs from 0 to 1. The y axis runs
 * down.
 */
export function toFrame({ height, plot, width }: Omit<typeof labels, 'texts'>) {
  const axis = { domain: [0, 1], grid: false, hidden: true, padding: 0 }
  return {
    axes: { x: axis, y: { ...axis, reverse: true } },
    height,
    legend: false,
    margin: {
      bottom: height - plot.y - plot.height,
      left: plot.x,
      right: width - plot.x - plot.width,
      top: plot.y,
    },
    width,
  }
}

/**
 * Reads the words back. Each one has three entries: at its foot, at its middle,
 * and at its top.
 */
export function readWords(svg: string) {
  return [...svg.matchAll(/<text ([^>]*)>([^<]*)</g)].flatMap(
    ([, rest = '', text = '']) => {
      const read = (name: string) =>
        new RegExp(`(?:^| )${name}="([^"]*)"`).exec(rest)?.[1]
      const [x, y, size] = ['x', 'y', 'font-size'].map((name) =>
        Number(read(name)),
      )
      // Capitals reach 0.7 of the size of a font.
      return [0, 0.35, 0.7].map((share) => ({
        anchor: read('text-anchor') ?? 'start',
        text,
        x: x!,
        y: y! - size! * share,
      }))
    },
  )
}

/** Reads the outlines of the marks. The first shape is the card. */
export function readOutlines(svg: string): readonly Outline.Outline[] {
  return [...svg.matchAll(/<(path|circle) ([^>]*)>/g)].map(
    ([, tag, rest = '']) => {
      const read = (name: string) =>
        new RegExp(`(?:^| )${name}="([^"]*)"`).exec(rest)?.[1] ?? ''
      if (tag === 'path') return Outline.read(read('d'))
      return Outline.circle(['cx', 'cy', 'r'].map((name) => Number(read(name))))
    },
  )
}

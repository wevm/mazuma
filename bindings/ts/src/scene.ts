/** @module What a chart draws and where, for a program that paints its own chart. */
import type { Axis } from './internal/data.js'

export type { Axis }

type Box = {
  readonly height: number
  readonly width: number
  readonly x: number
  readonly y: number
}

type Sample =
  | 'box'
  | 'circle'
  | 'cross'
  | 'diamond'
  | 'line'
  | 'ramp'
  | 'square'
  | 'star'
  | 'triangle'
  | 'wye'

/** A color that the author fixed, or a place in the palette. A theme decides without both. */
type Fixed = { readonly color?: string; readonly palette?: number }

export type Line = Fixed & {
  readonly part: string
  readonly type: 'line'
  readonly x1: number
  readonly x2: number
  readonly y1: number
  readonly y2: number
}

export type Item =
  | Line
  | (Box & { readonly type: 'backdrop' })
  | (Box & {
      readonly category: number
      readonly end: 'bottom' | 'closed' | 'horizontal' | 'left' | 'right' | 'top' | 'vertical'
      /** The two ends on the value axis, after stacking. */
      readonly from: number
      readonly mark: number
      readonly radius?: number
      readonly row: number
      readonly series: number
      readonly to: number
      readonly type: 'bar'
      readonly value: number
    })
  | (Box & {
      readonly mark: number
      readonly row: number
      readonly series?: number
      /** From the palest color, 0, to the strongest, 1. */
      readonly shade?: number
      readonly type: 'cell'
    })
  | {
      readonly diameter: number
      readonly mark: number
      readonly row: number
      readonly series?: number
      readonly shade?: number
      readonly symbol: Exclude<Sample, 'box' | 'line' | 'ramp'>
      readonly type: 'dot'
      readonly x: number
      readonly y: number
    }
  | {
      /** The outline in the syntax of an SVG path. */
      readonly d: string
      readonly mark: number
      /** `wash` is a pale area, and `solid` is a part of a stack. */
      readonly paint: 'solid' | 'stroke' | 'wash'
      readonly series: number
      readonly type: 'path'
    }

export type Text = Fixed & {
  readonly anchor: 'end' | 'middle' | 'start'
  readonly part: string
  /** Degrees around the point of the text, clockwise. */
  readonly rotate: number
  readonly text: string
  readonly x: number
  readonly y: number
}

/** Positions in pixels, without colors. The items have the order of their paint. */
export type Scene = {
  readonly axes: readonly Axis[]
  /** One sentence for a reader who does not see the chart. */
  readonly description: string
  readonly grid: readonly Line[]
  readonly height: number
  readonly items: readonly Item[]
  readonly plot: Box
  readonly series: readonly (Fixed & { readonly name: string; readonly sample: Sample })[]
  readonly swatches: readonly (Box & {
    readonly sample: Sample
    readonly series: number
    readonly shade?: number
  })[]
  readonly texts: readonly Text[]
  readonly width: number
}

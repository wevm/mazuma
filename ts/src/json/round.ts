/** @module Charts without straight axes in chart files. */
import type { Chart, Part } from '../chart.js'
import { centered } from '../centered.js'
import type { Row, Theme } from '../internal/types.js'
import { layered } from '../layered.js'
import { unlabeled } from '../unlabeled.js'
import { arc, needle } from './arc.js'
import * as Axes from './axes.js'
import type { Context, Kind } from './disc.js'
import { flow } from './flow.js'
import { funnel } from './funnel.js'
import { legend } from './legend.js'
import * as Reader from './reader.js'
import type { Registration } from './registry.js'
import { tree } from './tree.js'
import { wordsOf } from './words.js'

const kinds: Readonly<Record<string, Kind>> = { arc, flow, funnel, needle, tree }

/** The keys of every round mark. */
const common =
  'dash data ends fill fill_opacity format label layer name names opacity stroke stroke_width type'

/** Reads a mark with its layer. */
function markOf(mark: unknown, path: string, shared: Context): layered.Layer {
  const { data, parts, theme } = shared
  const type = (mark as Reader.Json | undefined)?.['type'] as string
  if (type === 'text') return wordsOf(Reader.open(mark, path, 'dx dy fill layer text type'), theme)
  const kind = Object.hasOwn(kinds, type) ? kinds[type]! : undefined
  if (!kind)
    throw new Reader.FileError(
      `${path}.type`, `expected one of: ${Object.keys(kinds).join(', ')}, text`,
    )
  const own = Reader.open(mark, path, `${common} ${kind.keys}`)
  return {
    layer: Reader.number(own, 'layer', -1e6, 1e6),
    mark: kind.read(own, { data: own.value['data'] ?? data, parts, theme }),
  }
}

/** Returns whether a file has a mark of a kind. */
const has = ({ value: { marks } }: Reader.Reader, names: readonly string[]) =>
  (marks as readonly Reader.Json[]).some((mark) => names.includes(mark?.['type'] as string))

export const round: Registration = {
  chart: { keys: 'coordinates', read: () => ({}) },
  file: {
    claims: (own) => own.value['coordinates'] === undefined && has(own, Object.keys(kinds)),
    read(own, theme) {
      const { data = [], legend: names, marks } = own.value
      const parts: Part[] = []
      const found = (marks as readonly unknown[]).map((mark, i) =>
        markOf(mark, `marks[${i}]`, { data, parts, theme }),
      )
      const margin = Axes.marginOf(own)
      return {
        chart: {
          axes: margin === undefined ? undefined : { margin: marginOf(margin) },
          data: Array.isArray(data) ? (data as readonly Row[]) : [],
          marks: found[1] ? [layered(...found)] : [found[0]!.mark],
        },
        finish({ legend: shown, parts: others = [], summary }) {
          const none = { ...own, value: { ...own.value, legend: false } }
          const { legend: hidden } = legend.chart!.read(none, {} as Chart, {} as never)
          // A legend names what the labels of a pie do not.
          const isAuto = names === undefined || names === true
          return {
            legend: isAuto ? unlabeled(shown!, hidden) : shown,
            parts: [...others, ...parts],
            summary: summary && centered(summary),
          }
        },
      }
    },
  },
}

function marginOf(margin: NonNullable<ReturnType<typeof Axes.marginOf>>) {
  const none = { bottom: 0, left: 0, right: 0, top: 0 }
  return typeof margin === 'number'
    ? { bottom: margin, left: margin, right: margin, top: margin }
    : { ...none, ...margin }
}

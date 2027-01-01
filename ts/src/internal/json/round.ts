/** @module Charts without straight axes in chart files. */
import type * as Axis from '../../Axis.js'
import type * as Chart from '../../Chart.js'
import * as Legend from '../../Legend.js'
import * as Mark from '../../Mark.js'
import * as Scale from '../../Scale.js'
import * as Summary from '../../Summary.js'
import { arc, needle } from './arc.js'
import * as Axes from './axes.js'
import { refuseZoom } from './disc.js'
import type { Context, Kind } from './disc.js'
import { flow } from './flow.js'
import { funnel } from './funnel.js'
import { legend } from './legend.js'
import * as Marks from './marks.js'
import * as Reader from './reader.js'
import type { Registration } from './registry.js'
import * as Rows from './rows.js'
import { tree } from './tree.js'
import { wordsOf } from './words.js'

const kinds: Readonly<Record<string, Kind>> = {
  arc,
  flow,
  funnel,
  needle,
  tree,
}

/** The keys of every round mark. */
const common =
  'dash data ends fill fill_opacity format label layer name names opacity stroke stroke_width type'

/** Reads a file with a mark that has no straight axes. */
export const round: Registration = {
  file: {
    claims: (file) =>
      Array.isArray(file?.['marks']) &&
      file['marks'].some((mark) => Object.hasOwn(kinds, Reader.kindOf(mark))),
    keys: 'coordinates',
    read(own, theme) {
      const { data, marks } = own.value
      const parts: Chart.Part[] = []
      const dataOf: Context['data'] = ({ place, value }) => {
        if (value['data'] !== undefined) return [value['data'], place('data')]
        if (data === undefined)
          throw new Reader.FileError({
            path: 'data',
            reason: 'a chart needs data',
          })
        return [data, 'data']
      }
      // Every mark without own data reads the same table.
      let table: readonly Chart.Row[] | undefined
      const rows = ({ value }: Reader.Reader) => {
        if (value['data'] !== undefined) return Rows.open(value['data'])
        return (table ??= data === undefined ? Rows.absent : Rows.open(data))
      }
      const found = (marks as readonly unknown[]).map((mark, i) =>
        markOf(mark, `marks[${i}]`, { data: dataOf, parts, rows, theme }),
      )
      if (table === Rows.absent)
        throw new Reader.FileError({
          path: 'data',
          reason: 'a chart needs data',
        })
      refuseZoom(own)
      // No axis writes its values, so a pattern for them can mean dates too.
      for (const axis of Axes.open(own).values()) {
        Reader.text(axis, 'format')
        const value = { ...axis.value, format: undefined }
        Axes.read({ ...axis, value }, Scale.linear)
      }
      const margin = Axes.marginOf(own)
      return {
        chart: {
          axes: margin === undefined ? undefined : { margin: marginOf(margin) },
          data: Array.isArray(data) ? (data as readonly Chart.Row[]) : [],
          marks: found[1]
            ? [Mark.layered(...found)]
            : found.map(({ mark }) => mark),
        },
        finish: ({ legend: shown, parts: others = [], summary }) => ({
          legend: shown && legendOf(own, shown),
          parts: [...others, ...parts],
          summary: summary && Summary.centered(summary),
        }),
      }
    },
  },
}

/**
 * Returns the legend of a chart. Without a choice in the file, it names what
 * the labels of a pie do not.
 */
function legendOf(own: Reader.Reader, shown: Legend.Legend): Legend.Legend {
  const { legend: choice } = own.value
  if (choice !== undefined && choice !== true) return shown
  const hidden = { ...own, value: { ...own.value, legend: false } }
  return Legend.unlabeled(shown, legend.chart.read(hidden).legend)
}

/** Reads a mark with its layer. */
function markOf(
  mark: unknown,
  path: string,
  shared: Context,
): Mark.layered.Layer {
  const type = Reader.kindOf(mark)
  if (type === 'text') return wordsOf(mark, path, shared.theme)
  const kind = Object.hasOwn(kinds, type) ? kinds[type] : undefined
  if (!kind) {
    const list = 'arc, flow, funnel, needle, text, or tree'
    const reason = `'${type}' does not fit beside round marks, use ${list}`
    throw new Reader.FileError({ path: `${path}.type`, reason })
  }
  Marks.refuseCode(mark as Reader.Json, path)
  const own = Reader.open(mark, path, `${common} ${kind.keys}`)
  Reader.text(own, 'names')
  const layer = Reader.number(own, 'layer', -1e6, 1e6)
  const read = kind.read(own, shared)
  return {
    layer,
    mark: Reader.placed(path, (scene) => {
      const draw = read(scene)
      return draw && Reader.placed(path, draw)
    }),
  }
}

/** Returns the space on each side. One number holds for all of them. */
function marginOf(margin: Partial<Axis.Sides> | number): Axis.Sides {
  const none = { bottom: 0, left: 0, right: 0, top: 0 }
  return typeof margin === 'number'
    ? { bottom: margin, left: margin, right: margin, top: margin }
    : { ...none, ...margin }
}

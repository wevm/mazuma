/** @module The limits that only the data shows. A page draws past them, and a server refuses. */
import type { Chart } from '../chart.js'
import { dataOf } from '../internal/ends.js'
import type { Axis, Legend, Scale } from '../internal/types.js'
import { time } from '../scales/time.js'
import * as Reader from './reader.js'

/** The years 1 to 9999. */
const [first, final] = [-62_135_596_800_000, 253_402_300_799_999]
/** The smallest side of the plot in pixels. */
export const plotMin = 16

/** Refuses an axis without a length, and one with too many ticks. */
const checkScale = (path: string, scale: Scale, step: unknown): Scale => ({
  ...scale,
  fit(track, scene) {
    try {
      scale.fit(track, scene)
    } finally {
      const { hi, lo } = track
      const [least, most] = dataOf(scene, track)
      // The space of a bar can pass the first year, and no value can.
      if (scale === time && (least < first || most > final))
        throw new Reader.FileError(path, 'a time axis holds the years 1 to 9999')
      if (!(lo < hi))
        throw new Reader.FileError(`${path}.domain`, 'the data lies outside the domain')
      const width = typeof step === 'number' ? step : Infinity
      if (Math.floor(hi / width + 1e-9) - Math.ceil(lo / width - 1e-9) > 1000)
        throw new Reader.FileError(`${path}.tick_step`, 'the step makes more than 1000 ticks')
    }
  },
})

/** Refuses names beside the plot that need more height than the chart has. */
const checkLegend = (legend: Legend): Legend => (scene) => {
  const draw = legend(scene)
  return draw && ((top) => {
    const { height, outside: { least = 0 } = {}, plot } = scene
    // A chart that is also too narrow names its width first.
    if (least && plot[2] >= plotMin && least > height - top)
      throw new Reader.FileError('height', 'the chart is too low for its legend')
    draw(top)
  })
}

/** Returns a chart of a file that throws a `FileError` for each limit of the core. */
export function check(chart: Chart, file: object): Chart {
  const { axes: options = {} } = file as { axes?: Record<string, { tick_step?: unknown }> }
  const axes = Object.entries(chart.axes ?? {}).map(([name, own]) => {
    const axis = own as Axis
    if (!/^[xy]/.test(name) || !axis?.scale) return [name, own]
    const scale = checkScale(`axes.${name}`, axis.scale, options[name]?.tick_step)
    return [name, { ...axis, scale }]
  })
  const { legend } = chart
  return { ...chart, axes: Object.fromEntries(axes), legend: legend && checkLegend(legend) }
}

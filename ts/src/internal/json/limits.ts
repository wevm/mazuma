/**
 * @module The limits that only the data shows. A page draws past them, and a
 * server refuses.
 */
import type * as Axis from '../../Axis.js'
import type * as Chart from '../../Chart.js'
import * as ChartFile from '../../ChartFile.js'
import type * as Legend from '../../Legend.js'
import * as Scale from '../../Scale.js'
import type * as Scene from '../../Scene.js'
import { dataOf } from '../ends.js'
import { place } from '../layout.js'
import * as Reader from './reader.js'

/** The years 1 to 9999. */
const [first, final] = [-62_135_596_800_000, 253_402_300_799_999]
/** The smallest side of the plot in pixels. */
export const plotMin = 16
/** The most series of a chart. */
const seriesMax = 256

/**
 * Returns a chart of a file that throws a `FileError` for each limit of the
 * core.
 */
export function check(chart: Chart.Chart, file: object): Chart.Chart {
  type Own = { readonly tick_step?: unknown; readonly ticks?: unknown }
  const { axes: options = {} } = file as {
    readonly axes?: Readonly<Record<string, Own>> | undefined
  }
  const axes = Object.entries(chart.axes ?? {}).map(([name, own]) => {
    const axis = own as Axis.Axis
    if (!/^[xy]/.test(name) || !axis?.scale) return [name, own]
    const { tick_step: step, ticks } = options[name] ?? {}
    // A list takes the place of the step, and dates have none.
    const hasStep =
      axis.scale !== Scale.time &&
      !(ticks as readonly unknown[] | undefined)?.length
    const scale = checkScale(
      `axes.${name}`,
      axis.scale,
      hasStep ? step : undefined,
    )
    return [name, { ...axis, scale }]
  })
  const { legend, marks } = chart
  return {
    ...chart,
    axes: Object.fromEntries(axes),
    legend: legend && checkLegend(legend),
    // The last mark checks the series, because a chart can count its marks.
    marks: marks.map((mark, i) =>
      marks[i + 1]
        ? mark
        : (scene) => {
            const draw = mark(scene)
            checkSeries(scene, file)
            return draw
          },
    ),
  }
}

/** Refuses too many series, after every mark has read its rows. */
function checkSeries(scene: Scene.Scene, file: object): void {
  const { disc, polar, series, width } = scene
  if (series.length <= seriesMax) return
  let path = 'marks'
  if (disc && !polar) {
    // A mark without straight axes counts its own parts, and the first one with
    // too many of them has the mistake.
    const { marks } = file as { readonly marks: readonly unknown[] }
    const at = marks.findIndex((_, i) => {
      const first = ChartFile.parse({ ...file, marks: marks.slice(0, i + 1) })
      return place(first, width).series.length > seriesMax
    })
    path = `marks[${at}]`
  }
  throw new Reader.FileError({
    path,
    reason: `a chart holds ${seriesMax} series or fewer`,
  })
}

/** Refuses an axis without a length, and one with too many ticks. */
function checkScale(
  path: string,
  scale: Scale.Scale,
  step: unknown,
): Scale.Scale {
  const checkEnds = (track: Axis.Track, scene: Scene.Scene) => {
    const { hi, lo } = track
    const [least, most] = dataOf(scene, track)
    // The space of a bar can pass the first year, and no value can.
    if (scale === Scale.time && (least < first || most > final))
      throw new Reader.FileError({
        path,
        reason: 'a time axis holds the years 1 to 9999',
      })
    // An axis beside its data leaves the ends that the file fixes.
    const [start = lo, end = hi] =
      track.domain?.map((own) => own ?? undefined) ?? []
    if (!(lo < hi) || start !== lo || end !== hi)
      throw new Reader.FileError({
        path: `${path}.domain`,
        reason: 'the data lies outside the domain',
      })
    const width = typeof step === 'number' ? step : Infinity
    if (Math.floor(hi / width + 1e-9) - Math.ceil(lo / width - 1e-9) > 1000)
      throw new Reader.FileError({
        path: `${path}.tick_step`,
        reason: 'the step makes more than 1000 ticks',
      })
  }
  const fit: Scale.Scale['fit'] = (track, scene) => {
    let failure: unknown
    try {
      scale.fit(track, scene)
    } catch (error) {
      if (error instanceof Reader.FileError) throw error
      failure = error
    }
    // A limit explains why an axis without a length fails.
    checkEnds(track, scene)
    if (failure) throw failure
  }
  return { ...scale, fit, origin: scale }
}

/** Refuses names beside the plot that need more height than the chart has. */
function checkLegend(legend: Legend.Legend): Legend.Legend {
  return (scene) => {
    const draw = legend(scene)
    return (
      draw &&
      ((top) => {
        const { height, outside: { least = 0 } = {}, plot } = scene
        // A chart that is also too narrow names its width first.
        if (least && plot[2] >= plotMin && least > height - top)
          throw new Reader.FileError({
            path: 'height',
            reason: 'the chart is too low for its legend',
          })
        draw(top)
      })
    )
  }
}

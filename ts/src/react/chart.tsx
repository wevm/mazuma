/** @module A chart as a component. A server draws its first picture. */
import { picture } from '#picture'
import * as React from 'react'
import * as Dom from 'react-dom'
import * as Chart_ from '../Chart.js'
import { areSame, isSame, live, marksOf, read } from './children.js'
import type { Children } from './children.js'
import { Context, useDrawing } from './context.js'
import type { State } from './context.js'

/** The chart of the last render. */
type Drawing = Children & {
  readonly chart: Chart_.Chart
  /** What the chart comes from. */
  readonly source: unknown
  /** The number of times that the parts changed. */
  readonly turn: number
}

/**
 * Draws a chart in a `div`, and follows its width. The marks lie in the order
 * of the children. A server draws the first picture, and the browser takes it
 * over.
 *
 * @example
 * ```tsx
 * import { Format } from '@wevm/sanguine'
 * import { Bar, Chart, Keys, Tooltip } from '@wevm/sanguine/react'
 *
 * export function Revenue() {
 *   return (
 *     <Chart
 *       axes={{ y: { format: Format.number('$') } }}
 *       data={[
 *         { month: 'Jan', revenue: 41200 },
 *         { month: 'Feb', revenue: 38900 },
 *       ]}
 *       title="Revenue"
 *     >
 *       <Bar x="month" y="revenue" />
 *       <Tooltip />
 *       <Keys />
 *     </Chart>
 *   )
 * }
 * ```
 *
 * @param props - The options of a chart, and the marks and the parts as
 * children.
 * @returns The element with the picture, and with the elements on top of it.
 */
export function Chart(props: Chart.Props): React.ReactElement {
  const { className, id, style } = props
  const host = React.useRef<HTMLDivElement>(null)
  const last = React.useRef<Drawing>(null)
  const show = React.useRef<(state: State) => void>(undefined)
  const shown = React.useRef<Chart_.Chart>(undefined)
  const view = React.useRef<Chart_.mount.View>(null)
  const drawing = (last.current = open(props, last.current))
  const { chart, layers, parts, turn } = drawing

  useDrawing(() => {
    // The picture on the page can show an older chart. The next effect then
    // draws the new one.
    shown.current ??= chart
    const own = parts.map(({ make }, i) =>
      make(live(() => last.current?.parts[i]?.props ?? {}) as never),
    )
    const tell: Chart_.Part = (stage) => follow(stage, show)
    view.current =
      host.current &&
      Chart_.hydrate(host.current, {
        ...shown.current,
        parts: [...(chart.parts ?? []), ...own, tell],
      })
    return view.current?.destroy
  }, [turn])
  useDrawing(() => {
    if (shown.current === chart) return
    shown.current = chart
    view.current?.update(chart)
  }, [chart])

  return (
    <div
      className={className}
      id={id}
      style={{ position: 'relative', ...style }}
    >
      <div
        // The chart takes over the picture of a server.
        dangerouslySetInnerHTML={{ __html: picture(chart) }}
        ref={host}
        suppressHydrationWarning
      />
      {layers[0] && (
        <Layers chart={chart} show={show}>
          {layers}
        </Layers>
      )}
    </div>
  )
}

export declare namespace Chart {
  type Props = Partial<Chart_.Chart> & {
    /**
     * A whole chart. The other props replace its options, and the children add
     * to it.
     */
    readonly chart?: Chart_.Chart | undefined
    /**
     * Marks, parts such as `<Tooltip>`, and elements that lie on top of the
     * chart.
     */
    readonly children?: React.ReactNode | undefined
    /** The class of the element. */
    readonly className?: string | undefined
    /** The identifier of the element. */
    readonly id?: string | undefined
    /** The style of the element. */
    readonly style?: React.CSSProperties | undefined
  }
}

/** Reads the props. The chart stays when nothing in it changed. */
function open(props: Chart.Props, last: Drawing | null): Drawing {
  const { chart, children, className: _, id: __, style: ___, ...own } = props
  const found = read(children)
  const source = [chart, own, found.marks]
  const isKept = !last || areSame(found.parts, last.parts)
  const turn = (last?.turn ?? 0) + (isKept ? 0 : 1)
  if (last && isSame(source, last.source)) return { ...last, ...found, turn }
  const marks = [...(own.marks ?? chart?.marks ?? []), ...marksOf(found.marks)]
  return {
    ...found,
    chart: { data: [], ...chart, ...own, marks },
    source,
    turn,
  }
}

/**
 * Tells the elements on top about each drawing, and about the active position.
 */
function follow(
  stage: Chart_.Stage,
  show: React.RefObject<((state: State) => void) | undefined>,
): () => void {
  const { follow, select } = stage
  let index = -1
  const tell = () => show.current?.({ index, scene: stage.scene, stage })
  if (select)
    stage.select = (next, row) => {
      const words = select((index = next), row)
      tell()
      return words
    }
  // The marks move, and the elements on top move with them.
  stage.follow = (seconds) => {
    if (follow) follow(seconds)
    else if (index >= 0) select?.(index)
    // The first step runs inside of an effect. The others end before the
    // browser paints.
    queueMicrotask(() => Dom.flushSync(tell))
  }
  return tell
}

/** Holds the elements on top. They render again alone, without the chart. */
function Layers(props: {
  readonly chart: Chart_.Chart
  readonly children: React.ReactNode
  readonly show: React.RefObject<((state: State) => void) | undefined>
}): React.ReactElement {
  const { chart, children, show } = props
  const [state, setState] = React.useState<State>(() => ({
    index: -1,
    scene: Chart_.layout(chart),
  }))
  useDrawing(() => {
    show.current = setState
  }, [show])
  return (
    <div style={{ inset: 0, pointerEvents: 'none', position: 'absolute' }}>
      <Context.Provider value={state}>{children}</Context.Provider>
    </div>
  )
}

/**
 * @module Every key of a panel: the positions, the values at one position,
 * pages, and the ends.
 */
import type * as Chart from './Chart.js'
import * as Keys from './Keys.js'
import * as Numbers from './internal/numbers.js'

type Target = readonly [index: number, row?: number | undefined]

/**
 * Takes the place of `Keys.create` for a chart with a panel. The arrows of the
 * other direction choose one value of a position, and a screen reader reads it.
 */
export function create(): Chart.Part {
  return (stage) => {
    const { root } = stage
    const refresh = Keys.create()(stage)
    const input = root.firstElementChild as HTMLInputElement
    // The focus starts at the first position.
    input.value = '0'
    input.onkeydown = (event) => {
      const { altKey, ctrlKey, key, metaKey } = event
      if (altKey || ctrlKey || metaKey) return
      stage.scene.press?.(event)
      if (key === 'Escape') stage.select!(-1)
      const target = stage.step ? stage.step(key) : stepOf(stage, key)
      if (!target) return
      input.value = `${target[0]}`
      input.ariaValueText = stage.select!(...target)
      event.preventDefault()
    }
    return refresh
  }
}

/**
 * Returns where a key leads in a chart that shows every value at a position.
 */
function stepOf(stage: Chart.Stage, key: string): Target | undefined {
  const { active, scene, stops = [] } = stage
  const { index = -1, row } = active?.() ?? {}
  const { isLevel } = scene
  const last = stops.length - 1
  const step = (more: string, less: string) =>
    key === more ? 1 : key === less ? -1 : 0
  const across = step('ArrowRight', 'ArrowLeft')
  const down = step('ArrowDown', 'ArrowUp')
  const page = step('PageDown', 'PageUp') * Math.ceil(last / 10)
  const edge = step('End', 'Home')
  if (!across && !down && !page && !edge) return undefined
  if (edge) return [edge > 0 ? last : 0]
  if (index < 0) return [0]

  const endOf = (at: number) => stops[at]!.read().readings.length - 1
  const next = Numbers.clamp(index + page + (isLevel ? down : across), 0, last)
  // The keys of the other direction choose one value of the position.
  const turn = isLevel ? across : down
  const end = endOf(index)
  if (turn && !end) return undefined
  const from = row ?? (turn > 0 ? -1 : end + 1)
  const chosen = turn ? Numbers.clamp(from + turn, 0, end) : row
  const most = endOf(next)
  return [
    next,
    chosen === undefined || !most ? undefined : Math.min(chosen, most),
  ]
}

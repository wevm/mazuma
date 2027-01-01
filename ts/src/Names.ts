/**
 * @module The names in the legend that respond to a pointer, a finger, and the
 * keys.
 */
import type * as Chart from './Chart.js'
import type * as Scene from './Scene.js'
import * as Numbers from './internal/numbers.js'
import { ownersOf } from './internal/owner.js'
import { shapeOf, stepsOf } from './internal/pointer.js'

/** A name in the legend, and what a reader does with it. */
export type Named = {
  /** The place of the series in the legend. */
  readonly index: number
  /** The name of the series. */
  readonly name: string
  /**
   * A key that moves the focus to a name also enters it. Enter and Space click
   * it.
   */
  readonly type: 'click' | 'enter' | 'leave'
}

/**
 * Lets a reader choose a series in the legend. The chart needs a legend with
 * names.
 *
 * @example
 * ```ts
 * import { Chart, Legend, Line, Names, Tooltip } from '@wevm/sanguine'
 *
 * Chart.mount(document.body, {
 *   data: [
 *     { day: 'Mon', direct: 12, search: 30 },
 *     { day: 'Tue', direct: 48, search: 22 },
 *   ],
 *   legend: Legend.create(),
 *   marks: [Line.create({ x: 'day', y: ['direct', 'search'] })],
 *   parts: [Tooltip.create(), Names.create()],
 * })
 * // A pointer on 'direct' in the legend makes the other line pale.
 * ```
 *
 * @param options - Whether the other series become pale, and what runs.
 * @returns A part for `parts` of a chart.
 */
export function create(options: create.Options = {}): Chart.Part {
  const { focus = true, run } = options
  return (stage) => {
    const bar = open(stage)
    const buttons = bar.children as HTMLCollectionOf<HTMLButtonElement>
    /**
     * The series that a pointer or the focus is at, and the one that a click
     * keeps.
     */
    let [entered, held] = [-1, -1]

    const show = () => {
      if (!focus) return
      paint(stage, entered < 0 ? held : entered)
      for (const [i, button] of [...buttons].entries())
        button.ariaPressed = `${i === held}`
    }
    const tell = (index: number, type: Named['type'], event: Event) => {
      const { name } = stage.scene.series[index] ?? {}
      if (name !== undefined) run?.({ index, name, type }, event)
    }
    const enter = (next: number, event: Event) => {
      if (entered === next) return
      const last = entered
      entered = next
      tell(last, 'leave', event)
      // The names lie beside the plot, so no value belongs to them.
      if (next >= 0) stage.select?.(-1)
      tell(next, 'enter', event)
      show()
    }
    const press = (at: number, event: KeyboardEvent) => {
      if (event.key === 'Escape') held = -1
      show()
      move(bar, at, event)
    }
    const listen = <name extends keyof HTMLElementEventMap>(
      name: name,
      run: (at: number, event: HTMLElementEventMap[name]) => void,
    ) =>
      bar.addEventListener(name, (event) => {
        // The chart below has other uses for these events.
        event.stopPropagation()
        run([...buttons].indexOf(event.target as HTMLButtonElement), event)
      })
    listen('pointerover', enter)
    listen('pointerout', (_, event) => enter(-1, event))
    // A click moves the focus as well, and the pointer has entered already.
    listen('focusin', (at, event) => {
      if (buttons[at]?.matches(':focus-visible')) enter(at, event)
    })
    listen('focusout', (_, event) => enter(-1, event))
    listen('click', (at, event) => {
      held = held === at ? -1 : at
      tell(at, 'click', event)
      show()
    })
    listen('keydown', press)
    listen('pointerdown', () => {})
    listen('pointermove', () => {})

    return () => {
      const { named = [] } = stage.scene
      place(bar, stage.scene)
      if (!named[held]) held = -1
      show()
    }
  }
}

export declare namespace create {
  type Options = {
    /**
     * Whether the other series become pale. A click keeps a name.
     * @default true
     */
    readonly focus?: boolean | undefined
    /** Runs when a reader points at a name, leaves it, or clicks it. */
    readonly run?: ((named: Named, event: Event) => void) | undefined
  }
}

/** Adds the element that holds a button for each name. */
function open(stage: Chart.Stage): HTMLElement {
  const bar = document.createElement('div')
  bar.role = 'toolbar'
  bar.ariaLabel = 'Legend'
  bar.style.cssText = 'position:absolute;inset:0;pointer-events:none'
  stage.root.prepend(bar)
  return bar
}

/** Makes the shapes of the other series pale, or none of them. */
function paint(stage: Chart.Stage, chosen: number): void {
  const { scene } = stage
  const { hover: { veil = 0.68 } = {}, motion } = scene.theme.sizes ?? {}
  for (const [i] of scene.shapes.entries()) {
    const [owner] = ownersOf(scene, i + 1)
    const shape = shapeOf(stage, i + 1)
    if (!owner || !shape) continue
    const { style } = shape
    style.transition = `opacity ${motion?.fade ?? 0.16}s`
    // A shape without a series, such as a gray cell, belongs to no name.
    const isPale = chosen >= 0 && owner.series >= 0 && owner.series !== chosen
    style.opacity = isPale ? `${1 - veil}` : ''
  }
}

/** Moves the focus to another name with an arrow, or to one of the ends. */
function move(bar: HTMLElement, at: number, event: KeyboardEvent): void {
  const buttons = [...bar.children] as HTMLElement[]
  const [across, down, edge] = stepsOf(event.key)
  const step = across + down + edge * buttons.length
  const next = Numbers.clamp(at + step, 0, buttons.length - 1)
  const chosen = buttons[next]
  if (next === at || !chosen) return
  for (const button of buttons) button.tabIndex = button === chosen ? 0 : -1
  chosen.focus()
  event.preventDefault()
}

/** Puts a button over each name. */
function place(bar: HTMLElement, scene: Scene.Scene): void {
  const { named = [], series } = scene
  const buttons = bar.children as HTMLCollectionOf<HTMLButtonElement>
  while (buttons.length > named.length) bar.lastElementChild?.remove()
  // One stop of the Tab key leads to the names, and the arrows move between
  // them.
  const active = Math.max(
    [...buttons].findIndex((button) => button.matches(':focus')),
    0,
  )
  for (const [i, [left, top, width, height]] of named.entries()) {
    // A button that stays keeps the focus.
    const button =
      buttons[i] ?? bar.appendChild(document.createElement('button'))
    button.type = 'button'
    button.ariaLabel = series[i]?.name ?? ''
    button.tabIndex = i === active ? 0 : -1
    button.style.cssText =
      'position:absolute;padding:0;border:0;background:none;border-radius:6px;cursor:pointer;' +
      `pointer-events:auto;left:${left}px;top:${top}px;width:${width}px;height:${height}px`
  }
}

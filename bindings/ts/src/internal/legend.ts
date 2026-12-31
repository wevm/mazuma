/**
 * Makes the names in the legend respond to a pointer, a finger, and the keys. A page loads this
 * module with its first chart that asks for it.
 * @module
 */
import type { Client } from './client.js'
import { add, clamp, set } from './dom.js'
import * as Page from './page.js'
import type { Named } from './pointed.js'

type State = {
  readonly client: Client
  /** The series that a pointer or the focus is at. */
  entered?: number | undefined
  /** The series that a click keeps. */
  held?: number | undefined
  readonly page: Page.Page
  readonly parts: HTMLElement
}

/** Makes the shapes of the other series pale, or none of them. */
function paint({ client, entered, held, parts }: State): void {
  const { focus, names = [], parts: runs = [] } = client.data()
  if (!focus) return
  const chosen = entered ?? held
  const { children } = client.state.svg
  for (const [place, count, , series] of runs)
    for (let i = 0; i < count; i++) {
      const isPale = chosen !== undefined && series >= 0 && series !== chosen
      children[place + i]?.classList.toggle('sg-pale', isPale)
    }
  names.forEach(([series], i) =>
    set(parts.children[i]!, { 'aria-pressed': String(series === held) }),
  )
}

/** Puts a button over each name. A button that stays keeps the focus. */
function place(state: State): void {
  const { client, parts } = state
  const { names = [], series, size } = client.data()
  while (parts.childElementCount > names.length) parts.lastElementChild!.remove()
  // One stop of the Tab key leads to the names, and the arrows move between them.
  const active = [...parts.children].findIndex((button) => button.matches(':focus'))
  names.forEach(([own, ...box], i) => {
    const button = parts.children[i] ?? add(parts, 'button')
    const [left, top, width, height] = box.map(
      (value, k) => `${(value / size[k % 2]!) * 100}%`,
    )
    set(button, {
      'aria-label': series[own]![0],
      style: `left:${left};top:${top};width:${width};height:${height}`,
      tabindex: i === Math.max(active, 0) ? 0 : -1,
      type: 'button',
    })
  })
  if (state.held !== undefined && !names.some(([own]) => own === state.held))
    state.held = undefined
  paint(state)
}

function tell({ client, page }: State, series: number, type: Named['type'], event: Event): void {
  const name = client.data().series[series]?.[0] ?? ''
  page.options.onLegend?.({ index: series, name, type }, event)
}

/** Moves to a name, or away from all of them. */
function enter(state: State, next: number | undefined, event: Event): void {
  const { entered } = state
  if (entered === next) return
  state.entered = next
  if (entered !== undefined) tell(state, entered, 'leave', event)
  if (next !== undefined) {
    // The names lie beside the plot, so no value belongs to them.
    state.client.select(null)
    tell(state, next, 'enter', event)
  }
  paint(state)
}

/** Moves the focus with an arrow, or frees the name that a click keeps. */
function press(state: State, event: KeyboardEvent): void {
  const { key } = event
  const buttons = [...state.parts.children] as HTMLElement[]
  const last = buttons.length - 1
  const at = buttons.indexOf(event.target as HTMLElement)
  const step = /^Arrow(Right|Down)$/.test(key) ? 1 : /^Arrow(Left|Up)$/.test(key) ? -1 : 0
  const next = key === 'Home' ? 0 : key === 'End' ? last : clamp(at + step, 0, last)
  if (key === 'Escape') {
    state.held = undefined
    paint(state)
  } else if (next !== at) {
    buttons.forEach((button, i) => set(button, { tabindex: i === next ? 0 : -1 }))
    buttons[next]!.focus()
    event.preventDefault()
  }
}

/** Starts the names of a chart. */
export function start(page: Page.Page): void {
  const client = page.client!
  const { destroy, refresh } = client
  const parts = add(Page.find(page.host)!, 'div')
  parts.className = 'sg-names'
  set(parts, { 'aria-label': 'Legend', role: 'toolbar' })
  const state: State = { client, page, parts }

  const seriesOf = ({ target }: Event) => {
    const at = [...parts.children].indexOf(target as Element)
    return client.data().names?.[at]?.[0]
  }
  const on = (names: string, run: (event: never) => void) => {
    for (const name of names.split(' '))
      parts.addEventListener(name, (event) => {
        // The chart below has other uses for these events.
        event.stopPropagation()
        run(event as never)
      })
  }
  on('pointerover', (event: Event) => enter(state, seriesOf(event), event))
  on('pointerout', (event: Event) => enter(state, undefined, event))
  on('focusin', (event: Event) => {
    // A click moves the focus as well, and the pointer has entered already.
    if ((event.target as Element).matches(':focus-visible')) enter(state, seriesOf(event), event)
  })
  on('focusout', (event: Event) => enter(state, undefined, event))
  on('click', (event: Event) => {
    const series = seriesOf(event)
    if (series === undefined) return
    state.held = state.held === series ? undefined : series
    tell(state, series, 'click', event)
    paint(state)
  })
  on('keydown', (event: KeyboardEvent) => press(state, event))
  on('pointerdown pointermove', () => {})
  Object.assign(client, {
    destroy() {
      destroy()
      parts.remove()
    },
    refresh() {
      refresh()
      place(state)
    },
  })
  place(state)
}

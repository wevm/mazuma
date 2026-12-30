/**
 * Shows and moves the tooltip of a drawn chart. It reads the data beside the picture, and it needs
 * no WebAssembly.
 * @module
 */
import type * as Curve from './curve.js'
import type { Data } from './data.js'
import * as Dom from './dom.js'
import * as Panel from './panel.js'
import * as Place from './place.js'
import * as Spring from './spring.js'
import * as Stage from './stage.js'
import * as Target from './target.js'

/** One value at the active position. */
export type Item = {
  readonly color: string
  readonly name: string
  /** The place of the row in the data. */
  readonly row: number
  /** The place of the series in the legend, or -1 without one. */
  readonly series: number
  /** The value as the chart writes it. */
  readonly text: string
  readonly value: number
}

/** The position that a reader points at. */
export type Active = {
  readonly index: number
  /** The item nearest to the pointer, or the one that the keyboard chose. */
  readonly item: Item
  readonly items: readonly Item[]
  /** The name of the position, such as a month. */
  readonly title: string
  /** The sum of a stack, or an empty text. */
  readonly total: string
  /** The place in pixels of the element. */
  readonly x: number
  readonly y: number
}

export type Client = {
  readonly active: () => Active | null
  readonly data: () => Data
  readonly destroy: () => void
  /** Reads the data again after a new drawing or at a new width. */
  readonly refresh: () => void
  /** Moves to a position, or away from the chart with `null`. */
  readonly select: (index: number | null) => void
}

export declare namespace attach {
  type Options = {
    /** Runs on a click, a tap, Enter, or Space at an active position. */
    readonly onClick?: ((active: Active, event: Event) => void) | undefined
    /** Runs when the active position changes. */
    readonly onHover?: ((active: Active | null) => void) | undefined
  }
}

type State = Stage.Stage & {
  /** Whether the last move came from a key. */
  isKey: boolean
  readonly options: attach.Options
  /** The last place of the pointer. A key or a call to `select` clears it. */
  pointer: MouseEvent | undefined
  readonly spring: Spring.Spring
  timer: ReturnType<typeof setTimeout> | undefined
}

function describe(state: State): Active | null {
  const { at, data, row } = state
  if (at === null) return null
  const [x, y, title, total, values] = Stage.stop(state)
  const items = values.map(([place, text, value, row, , , , own]) => {
    const series = data.series[place]
    const color = series ? Dom.paint(series[2]) : ''
    return { color, name: own ?? series?.[0] ?? '', row, series: place, text, value }
  })
  const k = Stage.scale(state)
  return { index: at, item: items[row ?? 0]!, items, title, total, x: x * k, y: y * k }
}

/** Moves to a stop. `seconds` is the time of the way, and 0 jumps. */
function choose(state: State, target: Target.Target | null, seconds = 0): void {
  const { cursor, data, options, root, voice } = state
  const [at, row] = target ?? [null, null]
  const isSame = at === state.at && row === state.row
  if (isSame && seconds) return
  state.at = at
  state.row = row
  clearTimeout(state.timer)

  const isShown = at !== null && !!data.panel
  if (isShown) {
    Panel.write(state)
    if (state.isCallout && state.panel.offsetWidth > root.clientWidth) {
      state.isCallout = false
      Panel.write(state)
    }
    Panel.lift(state)
    const isStill = matchMedia('(prefers-reduced-motion:reduce)').matches
    const isHidden = getComputedStyle(cursor).opacity === '0'
    state.spring.aim(Place.find(state), isStill || isHidden ? 0 : seconds)
  } else {
    voice.textContent = ''
    for (const place of data.head) Stage.shape(state, place).style.opacity = ''
  }
  root.classList.toggle('sg-on', isShown)
  if (!isSame) options.onHover?.(describe(state))
}

/** Moves with a key. A held key says its last value only. */
function step(state: State, target: Target.Target, seconds?: number): void {
  state.isKey = true
  state.pointer = undefined
  choose(state, target, seconds)
  clearTimeout(state.timer)
  state.timer = setTimeout(() => {
    const { item, items, title } = describe(state)!
    const words = (state.row === null ? items : [item]).map(({ name, text }) =>
      items.length > 1 ? `${name} ${text}` : text,
    )
    state.voice.textContent = [title, ...words].join(', ')
  }, 250)
}

function press(state: State, event: KeyboardEvent): void {
  const { key } = event
  const { onClick } = state.options
  const active = describe(state)
  const target = Target.fromKey(state, key)
  if (event.ctrlKey || event.metaKey || event.altKey) return
  if (key === 'Escape') return choose(state, null)
  if (target) step(state, target, state.data.motion[1])
  else if (active && onClick && (key === 'Enter' || key === ' ')) onClick(active, event)
  else return
  event.preventDefault()
}

/** Listens to a pointer, a finger, and the keyboard. */
function listen(state: State, listeners: AbortController): void {
  const { options, root } = state
  type Events = HTMLElementEventMap
  const on = <name extends keyof Events>(names: name, run: (event: Events[name]) => void) => {
    for (const name of names.split(' '))
      root.addEventListener(name, (event) => run(event as Events[name]), listeners)
  }
  const leave = () => choose(state, null)
  on('pointermove pointerdown' as 'pointermove', (event) => {
    state.isKey = false
    state.pointer = event
    choose(state, Target.fromPoint(state, event), state.data.motion[0])
  })
  on('pointercancel', leave)
  // A finger leaves the screen, and the value stays to read it.
  on('pointerleave', (event) => event.pointerType !== 'touch' && leave())
  on('click', (event) => state.at !== null && options.onClick?.(describe(state)!, event))
  on('keydown', (event) => press(state, event))
  on('focus', () => {
    if (state.at === null && root.matches(':focus-visible')) step(state, [0, null])
  })
  on('blur', () => state.isKey && leave())
  document.addEventListener(
    'pointerdown',
    (event) => root.contains(event.target as Node) || leave(),
    listeners,
  )
}

/** Makes a drawn chart respond to a reader. */
export function attach(root: HTMLElement, options: attach.Options = {}): Client {
  let curves: Curve.Cache = new Map()
  const spring = Spring.create((position) => Place.paint(state, position, curves))
  const state: State = {
    ...Stage.read(root),
    at: null,
    isKey: false,
    options,
    pointer: undefined,
    root,
    row: null,
    spring,
    timer: undefined,
  }
  const listeners = new AbortController()
  const { active, label, panel, stops } = state.data

  if (stops[0] && (panel || options.onHover || options.onClick)) {
    listen(state, listeners)
    Dom.set(root, { 'aria-label': label, role: 'application', tabindex: 0 })
  }
  const first = stops.findIndex((s) => s[4].some((value) => value[3] === active))
  if (first >= 0) choose(state, [first, null])

  const select = (index: number | null, seconds?: number) =>
    choose(state, index !== null && state.data.stops[index] ? [index, null] : null, seconds)
  return {
    active: () => describe(state),
    data: () => state.data,
    destroy() {
      select(null)
      listeners.abort()
      spring.stop()
      root.removeAttribute('role')
      root.removeAttribute('tabindex')
    },
    refresh() {
      curves = new Map()
      Object.assign(state, Stage.read(root))
      Dom.set(root, { 'aria-label': state.data.label })
      if (state.at === null) return
      // New marks move under a pointer that stays, so the nearest one can be another.
      const { pointer } = state
      if (pointer) choose(state, Target.fromPoint(state, pointer))
      else select(state.at)
    },
    select(index) {
      state.pointer = undefined
      select(index, state.data.motion[1])
    },
  }
}

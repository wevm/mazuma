// Charts as their files hold them. The command line reads the same format.

import type { Chart as Drawable } from '@wevm/sanguine'
import { fromJson } from '@wevm/sanguine/json'

export type Row = Readonly<Record<string, unknown>>

export type Mark = Readonly<Record<string, unknown>> & { readonly type: string }

export type Theme = Readonly<Record<string, unknown>> & {
  readonly colors?: { readonly series?: readonly string[] }
}

/** `docs/chart.md` describes every key. */
export type Chart = Readonly<Record<string, unknown>> & {
  readonly height?: number | undefined
  readonly marks: readonly Mark[]
  readonly theme?: Theme | undefined
  readonly width?: number | undefined
}

/** Reads a chart as a file holds it, so without the functions of an application. It stands still. */
export const open = (file: object): Drawable =>
  fromJson(JSON.stringify(file), { motion: false })

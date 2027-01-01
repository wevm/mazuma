// Charts as their files hold them. The command line reads the same format.
import { ChartFile } from '@wevm/sanguine'
import type { Chart as Chart_ } from '@wevm/sanguine'

export type Row = Readonly<Record<string, unknown>>

export type Mark = Readonly<Record<string, unknown>> & { readonly type: string }

export type Theme = Readonly<Record<string, unknown>> & {
  readonly colors?:
    | { readonly series?: readonly string[] | undefined }
    | undefined
}

/** `docs/chart.md` describes every key. */
export type Chart = Readonly<Record<string, unknown>> & {
  readonly height?: number | undefined
  readonly marks: readonly Mark[]
  readonly theme?: Theme | undefined
  readonly width?: number | undefined
}

/**
 * Reads a chart as a file holds it, so without the functions of an application.
 * It stands still.
 */
export const open = (file: object): Chart_.Chart =>
  ChartFile.parse(JSON.stringify(file), { motion: false })

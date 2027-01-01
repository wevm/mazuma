// Every part of the comparison by its name. A new file in `parts/` joins the
// search without a change here.

import type { Part } from './values.js'

const files = import.meta.glob<{ readonly part: Part }>('./parts/*.ts', {
  eager: true,
})

export const parts: Readonly<Record<string, Part>> = Object.fromEntries(
  Object.entries(files).map(([file, { part }]) => [
    file.replace(/^.*\/|\.ts$/g, ''),
    part,
  ]),
)

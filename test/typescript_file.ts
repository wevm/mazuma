// Reads chart files for the implementation in TypeScript.

import { type Chart, FileError, fromJson } from './typescript.js'

/** Reads a chart, or nothing when this implementation does not draw its marks yet. */
export function open(file: object): Chart | undefined {
  try {
    return fromJson(file)
  } catch (error) {
    if (error instanceof FileError) return undefined
    throw error
  }
}

// Reads chart files for the implementation in TypeScript.

import { type Chart, fromJson } from './typescript.js'

/** Reads a chart as a file holds it, so without the functions of an application. It stands still. */
export const open = (file: object): Chart => fromJson(JSON.stringify(file), { motion: false })

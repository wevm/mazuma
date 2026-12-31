// Runs once before all tests of a command.

import * as fs from 'node:fs'
import type { TestProject } from 'vitest/node'
import * as Command from './command.js'
import * as Package from './package.js'

declare module 'vitest' {
  interface ProvidedContext {
    /** Whether a new image replaces the approved one. The option `-u` sets it. */
    readonly isUpdate: boolean
  }
}

export default function setup(project: TestProject): void {
  project.provide('isUpdate', project.config.snapshotOptions.updateSnapshot === 'all')
  if (Package.isSource) return
  if (!fs.existsSync(Command.binary))
    throw new Error('The command is absent. Run `bun run build` first.')
  Package.install()
}

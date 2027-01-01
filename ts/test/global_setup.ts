// Runs once before all tests of a command.

import * as fs from 'node:fs'
import * as path from 'node:path'
import type { TestProject } from 'vite-plus/test/node'
import * as Command from './command.js'
import * as Package from './package.js'

declare module 'vite-plus/test' {
  interface ProvidedContext {
    /**
     * Whether a new image replaces the approved one. The option `-u` sets it.
     */
    readonly isUpdate: boolean
  }
}

export default function setup(project: TestProject): void {
  project.provide(
    'isUpdate',
    project.config.snapshotOptions.updateSnapshot === 'all',
  )
  const files = [
    Command.binary,
    path.join(Package.output, 'oracle.wasm'),
    path.join(Package.folder, 'src/image.wasm'),
  ]
  const absent = files.find((file) => !fs.existsSync(file))
  if (absent)
    throw new Error(`${absent} is absent. Run \`bun run build:blood\` first.`)
  if (!Package.isSource) Package.install()
}

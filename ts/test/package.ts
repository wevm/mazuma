// Installs the packed library, and points its public names at it. `bun run build` in `bindings/ts`
// packs it first.

import * as childProcess from 'node:child_process'
import * as fs from 'node:fs'
import * as path from 'node:path'
import type { Plugin } from 'vitest/config'

export const root = path.join(import.meta.dirname, '..')
/** The folder of an application that installed the library from npm. */
export const app = path.join(root, 'dist/test')
/** The folder of the installed library. */
export const library = path.join(app, 'node_modules/@wevm/sanguine')
export const archive = path.join(root, 'dist/npm/sanguine.tgz')
/** The folder of the compiled implementation in TypeScript. */
const typescript = path.join(root, 'dist/typescript')

/** Whether the public names mean the source. This mode is for a quick look, and never for CI. */
export const isSource = process.env['SANGUINE_SOURCE'] === '1'

/** Unpacks the library as npm does. Its peers, such as React, come from the repository. */
export function install(): void {
  if (!fs.existsSync(archive))
    throw new Error('The package is absent. Run `bun run --cwd bindings/ts build` first.')
  fs.rmSync(app, { force: true, recursive: true })
  fs.mkdirSync(library, { recursive: true })
  const args = ['-xzf', archive, '-C', library, '--strip-components', '1']
  childProcess.execFileSync('tar', args)
  if (fs.existsSync(typescript)) fs.cpSync(typescript, `${library}-typescript`, { recursive: true })
  fs.writeFileSync(path.join(app, 'package.json'), '{ "private": true, "type": "module" }\n')
  // Bun would take the paths of the repository, and they lead to the source.
  fs.writeFileSync(path.join(app, 'tsconfig.json'), '{}\n')
}

/** Resolves both libraries and their entries as a module of the application does. */
export function packed(): Plugin {
  if (isSource && process.env['CI']) throw new Error('CI tests the packed library alone.')
  return {
    enforce: 'pre',
    name: 'sanguine:packed',
    resolveId(source) {
      if (isSource || !/^@wevm\/sanguine(-typescript)?(\/|$)/.test(source)) return undefined
      return this.resolve(source, path.join(app, 'index.js'), { skipSelf: true })
    },
  }
}

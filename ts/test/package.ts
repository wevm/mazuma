// Packs the library as npm would publish it, and installs it in an application
// for the tests.

import * as childProcess from 'node:child_process'
import * as fs from 'node:fs'
import * as path from 'node:path'
import type { Plugin } from 'vite-plus'

/** The folder of the package. */
export const folder = path.join(import.meta.dirname, '..')
/** The folder of the repository. */
export const root = path.join(folder, '..')
/** What the tests make. No commit and no package holds it. */
export const output = path.join(folder, 'test/dist')

export const { name }: { readonly name: string } = JSON.parse(
  fs.readFileSync(path.join(folder, 'package.json'), 'utf8'),
)
/** The folder of an application that installed the library from npm. */
export const app = path.join(output, 'app')
/** The folder of the installed library. */
export const library = path.join(app, 'node_modules', name)

/**
 * Whether the public name means the source. This mode is for a quick look, and
 * never for CI.
 */
export const isSource = process.env['SANGUINE_SOURCE'] === '1'

/**
 * Packs a copy, because Zile changes `package.json` in its place. Returns the
 * archive.
 */
export function pack(): string {
  const stage = path.join(output, 'package')
  fs.rmSync(stage, { force: true, recursive: true })
  for (const file of [
    'LICENSE',
    'README.md',
    'package.json',
    'src',
    'tsconfig.json',
  ])
    fs.cpSync(path.join(folder, file), path.join(stage, file), {
      recursive: true,
    })
  const run = (program: string, args: readonly string[]) =>
    childProcess.execFileSync(program, args, { cwd: stage, encoding: 'utf8' })
  try {
    run(path.join(folder, 'node_modules/.bin/zile'), ['publish:prepare'])
  } catch (error) {
    // The compiler reports its mistakes there.
    throw new Error(
      `Zile failed. ${(error as { stdout?: string | undefined }).stdout}`,
      {
        cause: error,
      },
    )
  }
  const file = run('npm', [
    'pack',
    '--silent',
    '--pack-destination',
    output,
  ]).trim()
  return path.join(output, file)
}

/**
 * Installs the library as npm does. Its peers, such as React, come from this
 * package.
 */
export function install(): void {
  const archive = pack()
  fs.rmSync(app, { force: true, recursive: true })
  fs.mkdirSync(library, { recursive: true })
  const args = ['-xzf', archive, '-C', library, '--strip-components', '1']
  childProcess.execFileSync('tar', args)
  fs.writeFileSync(
    path.join(app, 'package.json'),
    '{ "private": true, "type": "module" }\n',
  )
  // Bun would take the paths of this package, and they lead to the source.
  fs.writeFileSync(path.join(app, 'tsconfig.json'), '{}\n')
}

/** Resolves the library and its entries as a module of the application does. */
export function packed(): Plugin {
  if (isSource && process.env['CI'])
    throw new Error('CI tests the packed library alone.')
  return {
    enforce: 'pre',
    name: 'sanguine:packed',
    async resolveId(source) {
      // Only a build has the two files of this name.
      if (isSource && source === '#picture') {
        const file =
          this.environment.name === 'client' ? 'picture.browser' : 'picture'
        return this.resolve(path.join(folder, 'src/react', file))
      }
      if (source !== name && !source.startsWith(`${name}/`)) return undefined
      const entry = source.slice(name.length + 1)
      if (isSource)
        return this.resolve(path.join(folder, 'src', entry || 'index'))
      // No application can import these modules. The tests compare a few of
      // their results.
      if (entry.startsWith('internal/'))
        return path.join(library, 'dist', `${entry}.js`)
      // Vite starts at the root for an importer that does not exist, and this
      // package has the name.
      const importer = path.join(app, 'package.json')
      const found = await this.resolve(source, importer, { skipSelf: true })
      if (!found?.id.startsWith(library))
        throw new Error(`${source} is not the packed library.`)
      return found
    },
  }
}

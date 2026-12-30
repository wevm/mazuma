// Installs the packed library in an empty application, as a user of npm would.
// `bun run build` in `bindings/ts` packs it first.

import * as fs from 'node:fs'
import * as path from 'node:path'

export const root = path.join(import.meta.dir, '../..')
export const app = path.join(root, 'dist/web')

/** Installs into an application folder, and returns the folder of the installed package. */
export function install(target: string = app): string {
  const archive = path.join(root, 'dist/npm/sanguine.tgz')
  if (!fs.existsSync(archive))
    throw new Error('The package is absent. Run `bun run build` in `bindings/ts` first.')
  fs.rmSync(target, { force: true, recursive: true })
  fs.mkdirSync(path.join(target, 'node_modules/@wevm'), { recursive: true })
  const result = Bun.spawnSync(['tar', '-xzf', archive, '-C', target])
  if (result.exitCode !== 0) throw new Error(result.stderr.toString())
  const folder = path.join(target, 'node_modules/@wevm/sanguine')
  fs.renameSync(path.join(target, 'package'), folder)
  for (const name of ['react', 'react-dom', 'scheduler'])
    fs.cpSync(path.join(root, 'node_modules', name), path.join(target, 'node_modules', name), {
      dereference: true,
      recursive: true,
    })
  fs.writeFileSync(path.join(target, 'package.json'), '{ "private": true, "type": "module" }\n')
  return folder
}

// Installs the packed library in an empty application, as a user of npm would.
// `bun run build` in `bindings/ts` packs it first.

import * as fs from 'node:fs'
import * as path from 'node:path'

export const root = path.join(import.meta.dir, '../..')
export const app = path.join(root, 'dist/web')

/** Returns the folder of the installed package. */
export function install(): string {
  const archive = path.join(root, 'dist/npm/sanguine.tgz')
  if (!fs.existsSync(archive))
    throw new Error('The package is absent. Run `bun run build` in `bindings/ts` first.')
  fs.rmSync(app, { force: true, recursive: true })
  fs.mkdirSync(path.join(app, 'node_modules'), { recursive: true })
  const result = Bun.spawnSync(['tar', '-xzf', archive, '-C', app])
  if (result.exitCode !== 0) throw new Error(result.stderr.toString())
  const target = path.join(app, 'node_modules/sanguine')
  fs.renameSync(path.join(app, 'package'), target)
  for (const name of ['react', 'react-dom', 'scheduler'])
    fs.cpSync(path.join(root, 'node_modules', name), path.join(app, 'node_modules', name), {
      dereference: true,
      recursive: true,
    })
  fs.writeFileSync(path.join(app, 'package.json'), '{ "private": true, "type": "module" }\n')
  return target
}

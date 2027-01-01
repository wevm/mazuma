// Builds a script of an application with Vite, as an application does before a
// release.

import * as fs from 'node:fs'
import * as path from 'node:path'
import { build } from 'vite-plus'
import { app, packed } from './package.js'

export type Bundle = {
  /**
   * The code that a page loads at once, and the later modules that the test
   * names.
   */
  readonly code: string
  /** The address of the first script on the test site. */
  readonly path: string
}

export declare namespace bundle {
  type Options =
    | {
        readonly code: string
        readonly later?: readonly string[] | undefined
        readonly name: string
      }
    | { readonly file: string; readonly name: string }
}

/**
 * Bundles a file, or code that imports the library. The files go to a folder of
 * the test site.
 */
export async function bundle(options: bundle.Options): Promise<Bundle> {
  const { name } = options
  const outDir = path.join(app, name)
  const input = 'file' in options ? options.file : path.join(app, `${name}.js`)
  if ('code' in options) fs.writeFileSync(input, options.code)
  const chunks = await compile(input, name, outDir)
  // Vite writes the modules of a dynamic import apart. A page loads them only
  // for new data.
  const first = chunks.find((chunk) => chunk.isEntry)
  if (!first) throw new Error('Vite wrote no entry.')
  const later = 'code' in options ? (options.later ?? []) : []
  const roots = [first, ...chunks.filter((chunk) => later.includes(chunk.name))]
  // A module can import a part of another one. The page then loads both.
  const imports = new Set(roots.flatMap((chunk) => chunk.imports))
  const shared = chunks.filter(
    (chunk) => imports.has(chunk.fileName) && !roots.includes(chunk),
  )
  const code = [...roots, ...shared].map((chunk) => chunk.code).join('\n')
  return { code, path: `/${name}/${first.fileName}` }
}

async function compile(input: string, name: string, outDir: string) {
  // Vitest sets `test`, and Vite then keeps the checks of a development build.
  const { NODE_ENV } = process.env
  process.env['NODE_ENV'] = 'production'
  try {
    const result = await build({
      base: `/${name}/`,
      build: {
        emptyOutDir: true,
        outDir,
        rollupOptions: { input },
        target: 'es2022',
      },
      configFile: false,
      logLevel: 'silent',
      plugins: [packed()],
      root: app,
    })
    const outputs = (Array.isArray(result) ? result : [result]).flatMap(
      (part) => ('output' in part ? part.output : []),
    )
    return outputs.flatMap((part) => (part.type === 'chunk' ? [part] : []))
  } finally {
    if (NODE_ENV === undefined) delete process.env['NODE_ENV']
    else process.env['NODE_ENV'] = NODE_ENV
  }
}

// Bundles a script as an app does before a release, and counts its bytes.

import * as zlib from 'node:zlib'
import * as esbuild from 'esbuild'
import { root } from './package.js'

export type Bytes = {
  readonly code: string
  /** The size with gzip, level 9. */
  readonly gzip: number
  /** The modules of the library with code in the bundle, without the ones that hold types alone. */
  readonly modules: readonly string[]
}

/** Bundles code that imports `#sanguine`. Modules in `external` stay out. */
export function measure(code: string, external: readonly string[] = []): Bytes {
  const { metafile, outputFiles } = esbuild.buildSync({
    bundle: true,
    external: [...external],
    format: 'esm',
    logLevel: 'error',
    metafile: true,
    minify: true,
    platform: 'browser',
    stdin: { contents: code, resolveDir: root },
    target: 'es2022',
    write: false,
  })
  const [output] = Object.values(metafile.outputs)
  const modules = Object.entries(output!.inputs)
    .filter(([name, { bytesInOutput }]) => bytesInOutput > 0 && name.startsWith('dist/typescript'))
    .map(([name]) => name.replace('dist/typescript/dist/', '').replace('.js', ''))
  const { text } = outputFiles[0]!
  return { code: text, gzip: zlib.gzipSync(text, { level: 9 }).length, modules: modules.sort() }
}

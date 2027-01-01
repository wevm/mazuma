// Writes `exports` of `package.json` from the files of `src/`, and the list of
// modules in the index. Run `bun run build:exports` after a new public module.

import * as fs from 'node:fs'
import * as path from 'node:path'

const folder = path.join(import.meta.dirname, '..')
const source = path.join(folder, 'src')
const manifest = path.join(folder, 'package.json')
const index = path.join(source, 'index.ts')

/**
 * The modules that `Marks` and `Parts` give out, such as `Bar.ts` as
 * `Marks.bar`. An app has one name for a thing, so these have no entry.
 */
const given = new Set(
  ['Marks', 'Parts'].flatMap((name) =>
    [
      ...fs
        .readFileSync(path.join(source, `${name}.ts`), 'utf8')
        .matchAll(/from '\.\/(\w+)\.js'/g),
    ].map(([, module]) => module),
  ),
)

/**
 * Returns the names of the public modules in a folder. Only they start with a
 * capital letter.
 */
function modulesOf(place: string): readonly string[] {
  return fs
    .readdirSync(path.join(source, place))
    .filter((file) => /^[A-Z]\w*\.ts$/.test(file))
    .map((file) => path.basename(file, '.ts'))
    .filter((name) => !given.has(name))
    .sort()
}

/**
 * Returns the entries by their path. A folder with an index is an entry with
 * its own modules.
 */
export function toExports(): Readonly<Record<string, unknown>> {
  const entries = fs
    .readdirSync(source)
    .filter((place) => fs.existsSync(path.join(source, place, 'index.ts')))
    .sort()
  const entry = (name: string) => [`./${name}`, `./src/${name}.ts`] as const
  return {
    '.': './src/index.ts',
    ...Object.fromEntries(modulesOf('.').map(entry)),
    ...Object.fromEntries(
      entries.flatMap((place) => [
        [`./${place}`, `./src/${place}/index.ts`],
        ...modulesOf(place).map((name) => entry(`${place}/${name}`)),
      ]),
    ),
    './image.wasm': {
      src: './src/image.wasm',
      default: './dist/image.wasm',
    },
  }
}

/** Returns the index with one line for each module. Its comment stays. */
export function toIndex(): string {
  const [comment = ''] = fs.readFileSync(index, 'utf8').split('export * as')
  const lines = modulesOf('.').map(
    (name) => `export * as ${name} from './${name}.js'\n`,
  )
  return comment + lines.join('')
}

if (import.meta.main) {
  const text = JSON.parse(fs.readFileSync(manifest, 'utf8'))
  fs.writeFileSync(
    manifest,
    `${JSON.stringify({ ...text, exports: toExports() }, null, 2)}\n`,
  )
  fs.writeFileSync(index, toIndex())
}

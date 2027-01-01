// Compiles each example of the documentation against the packed library: the
// ones in the comments of the source, and the ones in the guides.

import * as childProcess from 'node:child_process'
import * as fs from 'node:fs'
import * as path from 'node:path'
import { expect, test } from 'vite-plus/test'
import * as Package from './package.js'

type Sample = {
  readonly code: string
  /** The code before it in the same file. A sample can import it. */
  readonly last: string | undefined
  /** The file with its line, such as `src/Bar.ts:12`. */
  readonly place: string
}

const files = [
  ...fs
    .readdirSync(path.join(Package.folder, 'src'), { recursive: true })
    .map((file) => `src/${file}`)
    .filter((file) => /\.tsx?$/.test(file) && !file.includes('.test.')),
  'README.md',
  '../README.md',
  ...fs
    .readdirSync(path.join(Package.root, 'docs'))
    .filter((file) => file.endsWith('.md'))
    .map((file) => `../docs/${file}`),
]

/** Returns the blocks of a file in TypeScript. A comment has a star before each line. */
function read(file: string): readonly Sample[] {
  const text = fs.readFileSync(path.join(Package.folder, file), 'utf8')
  const found = text.matchAll(/^( *(?:\* )?)```tsx?\n([^]*?)^ *(?:\* )?```$/gm)
  let last: string | undefined
  return [...found].map((match) => {
    const [, lead = '', block = ''] = match
    const code = block
      .split('\n')
      .map((line) => line.slice(lead.length))
      .join('\n')
    const line = text.slice(0, match.index).split('\n').length
    const sample = { code, last, place: `${file}:${line}` }
    last = code
    return sample
  })
}

test(
  'every example of the documentation compiles',
  { timeout: 120_000 },
  () => {
    const samples = files.flatMap(read)
    expect(samples.length).toBeGreaterThan(30)
    const folder = path.join(Package.app, 'samples')
    fs.rmSync(folder, { force: true, recursive: true })
    for (const [i, { code, last }] of samples.entries()) {
      const own = path.join(folder, `${i}`)
      fs.mkdirSync(own, { recursive: true })
      // The guide of a page imports the chart of the sample before it.
      if (code.includes("'./chart.js'") && last)
        fs.writeFileSync(path.join(own, 'chart.tsx'), last)
      // A sample without an import is a module too.
      fs.writeFileSync(path.join(own, 'index.tsx'), `${code}\nexport {}\n`)
    }
    fs.copyFileSync(
      path.join(Package.folder, 'test/server/apps/wasm.d.ts'),
      path.join(folder, 'wasm.d.ts'),
    )
    const { compilerOptions } = JSON.parse(
      fs
        .readFileSync(path.join(Package.folder, 'tsconfig.json'), 'utf8')
        .replace(/^\s*\/\/.*$/gm, ''),
    )
    // The samples end before the use of their last value.
    const options = { ...compilerOptions, noUnusedLocals: false, paths: {} }
    fs.writeFileSync(
      path.join(folder, 'tsconfig.json'),
      JSON.stringify({ compilerOptions: options }),
    )
    const { stdout } = childProcess.spawnSync(
      path.join(Package.folder, 'node_modules/.bin/tsc'),
      ['-p', folder, '--pretty', 'false'],
      { cwd: folder, encoding: 'utf8' },
    )
    const problems = stdout.replace(
      /^(\d+)\/(\w+)\.tsx\((\d+),/gm,
      (_, i: string, file: string, line: string) =>
        `${samples[Number(i)]!.place}, ${file} line ${line}, (`,
    )
    expect(problems).toBe('')
  },
)

// Builds what the tests use, and runs them.
//
// `bun run test` runs every test. `bun run test chart` runs the files with this word in their path,
// in Blood and in TypeScript. Other options go to Vitest: `-u` approves new pictures, and
// `-t tooltip` picks titles. `--no-build` keeps the last build.

import * as childProcess from 'node:child_process'
import * as path from 'node:path'

const root = path.join(import.meta.dirname, '..')

/** Runs a command, and ends this process when it fails. */
function run(command: readonly [string, ...string[]]): void {
  const [program, ...args] = command
  const { error, status } = childProcess.spawnSync(program, args, { cwd: root, stdio: 'inherit' })
  if (error) throw error
  if (status !== 0) process.exit(status ?? 1)
}

const args = process.argv.slice(2)
const options = args.filter((arg) => arg !== '--no-build')
const words = options.filter((arg) => !arg.startsWith('-'))

/** Returns the test files with one of the words in their path. */
function find(...patterns: readonly string[]): readonly string[] {
  const list = ['ls-files', '--cached', '--others', '--exclude-standard', ...patterns]
  const files = childProcess.execFileSync('git', list, { cwd: root, encoding: 'utf8' })
  return files.split('\n').filter((file) => words.some((word) => file.includes(word)))
}

const blood = find('*_tests.blood')
if (options.length === 0) run(['blood', 'test'])
else if (blood.length > 0) run(['blood', 'test', ...blood])

// Blood tests need no build of the command or of the package.
const isBloodAlone = blood.length > 0 && find('*.test.ts', '*.test.tsx').length === 0
if (!isBloodAlone) {
  if (options.length === args.length) run(['bun', 'run', 'build'])
  run([path.join(root, 'node_modules/.bin/vitest'), 'run', ...options])
}

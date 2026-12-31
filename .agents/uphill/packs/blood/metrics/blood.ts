/** @module Measures TigerStyle, architecture, and test rules in Git-tracked Blood source. */
import * as assert from 'node:assert/strict'
import * as fs from 'node:fs'
import * as path from 'node:path'
import * as Source from './source.js'

const functionLimit = 70
const lineLimit = 100
const interfaceLimit = 7
const wrapperLimit = 4

const lines: string[] = []

/** Runs a command, and returns its output with its exit status. */
function run(command: readonly string[]) {
  const result = Bun.spawnSync([...command])
  return {
    error: result.stderr.toString(),
    output: result.stdout.toString(),
    status: result.exitCode,
  }
}

/** Runs a `blood` verb that reports JSON. A verb that cannot report fails the measurement. */
function report<shape>(verb: readonly string[]): shape {
  const { error, output } = run(['blood', '--json', ...verb])
  try {
    return JSON.parse(output) as shape
  } catch {
    throw new Error(`blood ${verb.join(' ')} wrote no report: ${error || output}`)
  }
}

function emit(metric: string, item: string, value: string, note = '') {
  assert.match(metric, /^[a-z][a-z-]*$/)
  assert.notEqual(item, '')
  const text = (part: string) => JSON.stringify(part.replace(/[\r\n]+/g, ' '))
  lines.push([metric, text(item), value, note && `note ${text(note)}`].filter(Boolean).join(' '))
}

function check(metric: string, item: string, problems: readonly string[]) {
  const more = problems.length > 5 ? ` (and ${problems.length - 5} more)` : ''
  emit(metric, item, problems.length ? 'fail' : 'pass', problems.slice(0, 5).join('; ') + more)
}

const tracked = run(['git', 'ls-files', '--cached', '--deduplicate', '-z', '*.blood'])
if (tracked.status !== 0) throw new Error(`Could not list tracked files: ${tracked.error}`)

const files = tracked.output
  .split('\0')
  .filter((file) => file && fs.existsSync(file))
  .sort()
  .map((file) => ({ file, ...Source.read(fs.readFileSync(file, 'utf8')) }))
const manifests = new Set(['package.blood', 'workspace.blood'])
const sources = files.filter((entry) => !manifests.has(path.basename(entry.file)))
// Tests and their tools lie in `*_tests.blood`, in `testing.blood`, and in `src/testing/`.
// No build contains them.
const tools = /^src\/testing\/|(_tests|\/testing)\.blood$/
const production = sources.filter((entry) => !tools.test(entry.file))

// Lint findings, by file.
type Finding = { message: string; rule: string; span?: { file: string; line: number } | undefined }
const { findings } = report<{ findings?: readonly Finding[] | undefined }>(['lint'])
assert.ok(findings, 'blood lint reported no findings. Run `blood check` first')
for (const { file } of sources)
  check(
    'blood-lint',
    file,
    findings
      .filter((finding) => finding.span?.file === file)
      .map((finding) => `line ${finding.span?.line}: ${finding.message} (${finding.rule})`),
  )

// Rules for every source file.
for (const { code, comments, file, functions, items, text } of sources) {
  const long: string[] = []
  for (const fn of functions) {
    const size = fn.end - fn.line + 1
    emit('function-lines', `${file}::${fn.name}`, String(size), `lines ${fn.line}-${fn.end}`)
    if (size > functionLimit) long.push(`line ${fn.line}: ${fn.name} has ${size} lines`)
  }
  check('function-length', file, long)

  check(
    'recursion',
    file,
    functions
      .filter((fn) => Source.calls(fn.body, fn.name))
      .map((fn) => `line ${fn.line}: ${fn.name} calls itself`),
  )
  check(
    'compound-assertions',
    file,
    code
      .split('\n')
      .flatMap((line, index) =>
        /^\s*assert\b.*(&&)/.test(line) ? [`line ${index + 1}: two conditions`] : [],
      ),
  )
  check(
    'unsafe-services',
    file,
    code
      .split('\n')
      .flatMap((line, index) => (/\bstd\.Unsafe\b/.test(line) ? [`line ${index + 1}`] : [])),
  )

  const physical = text.split('\n')
  check(
    'line-length',
    file,
    physical.flatMap((line, index) =>
      [...line].length > lineLimit ? [`line ${index + 1}: ${[...line].length} columns`] : [],
    ),
  )
  check(
    'blood-indentation',
    file,
    code.split('\n').flatMap((line, index) => {
      const indent = /^\s*/.exec(line)?.[0] ?? ''
      // A continued expression aligns with the line above it.
      return indent.includes('\t') ||
        (indent.length % 4 && /^\s*(fn|for|if|let|match|priv|pub|return|while)\b/.test(line))
        ? [`line ${index + 1}`]
        : []
    }),
  )
  check(
    'comment-sentences',
    file,
    comments
      .filter((comment) => /^\p{Ll}/u.test(comment.text) || !/[.:!?)`]$/.test(comment.text))
      .map((comment) => `line ${comment.line}: ${comment.text.slice(0, 50)}`),
  )
  const name = path.basename(file)
  check('blood-file-names', file, /^[a-z][a-z0-9_]*\.blood$/.test(name) ? [] : [name])
  check(
    'visibility',
    file,
    items.filter((item) => item.bare).map((item) => `line ${item.line}: ${item.kind} ${item.name}`),
  )
}

// A wrapper has no invariant of its own. A function under four lines does not count.
for (const { file, functions } of production) {
  const measured = functions
    .filter((fn) => fn.end - fn.line + 1 >= wrapperLimit)
    .map((fn) => ({ ...fn, asserts: Source.asserts(fn) }))
  if (!measured.length) continue

  const total = measured.reduce((sum, fn) => sum + fn.asserts, 0)
  const bare = measured.filter((fn) => !fn.asserts).map((fn) => `${fn.name} (line ${fn.line})`)
  const note = bare.length ? `no assertions: ${bare.slice(0, 5).join(', ')}` : ''
  emit('assertion-density', file, String(Math.round((total / measured.length) * 100) / 100), note)
}

// Architecture, by module.
type Graph = { cycles: readonly unknown[]; modules: readonly { name: string }[] }
const graph = report<Graph>(['map', '--deps'])
const packages = [...new Set(production.map((entry) => path.dirname(entry.file)))]
for (const name of packages) {
  const cycles = graph.cycles
    .map((cycle) => JSON.stringify(cycle))
    .filter((cycle) => cycle.includes(`"${name}"`))
  check('module-cycle', name, cycles)

  const functions = production
    .filter((entry) => path.dirname(entry.file) === name)
    .flatMap((entry) => entry.items.filter((item) => item.kind === 'fn'))
  const shown = functions.filter((item) => !item.hidden).length
  const hidden = functions.length - shown
  check(
    'shallow-module',
    name,
    shown > interfaceLimit && hidden <= shown ? [`${shown} public functions hide ${hidden}`] : [],
  )
}

// Tests may only reach a package through its public functions.
for (const { file, tests } of sources.filter((entry) => entry.tests.length)) {
  const hidden = production
    .filter((entry) => path.dirname(entry.file) === path.dirname(file))
    .flatMap((entry) => entry.items.filter((item) => item.kind === 'fn' && item.hidden))
  for (const test of tests) {
    const reached = hidden.filter((item) => Source.calls(test.body, item.name))
    check(
      'test-scope',
      `${file}::${test.name}`,
      reached.map((item) => `calls the private ${item.name}`),
    )
    check(
      'test-titles',
      `${file}::${test.name}`,
      test.name.trim().split(/\s+/).length < 3 ? ['too short'] : [],
    )
  }
}

const output = process.env['UPHILL_METRICS']
assert.ok(output, 'uphill sets UPHILL_METRICS')
fs.appendFileSync(output, lines.map((line) => `${line}\n`).join(''))

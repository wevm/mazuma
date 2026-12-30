// Packs the built programs into the files of a GitHub release of the CLI.
//
// Run `bun scripts/release_cli.ts --input programs --output release --version 0.0.1-1`. The input
// holds one program for each target. The names, the checksums, and the installer follow the format
// of incur.

import * as fs from 'node:fs'
import * as path from 'node:path'
import * as zlib from 'node:zlib'
// The package does not export its installer. The pinned version keeps this path stable.
import * as Installer from '../node_modules/incur/dist/internal/binaryInstaller.js'

const name = 'sanguine'
const repository = 'wevm/sanguine'

// The Linux programs are static, so one program serves both C libraries.
const targets: Readonly<Record<string, readonly string[]>> = {
  'darwin-arm64': ['darwin-arm64'],
  'darwin-x64': ['darwin-x64'],
  'linux-arm64': ['linux-arm64-glibc', 'linux-arm64-musl'],
  'linux-x64': ['linux-x64-glibc-baseline', 'linux-x64-musl-baseline'],
}

function option(key: string): string {
  const value = process.argv[process.argv.indexOf(`--${key}`) + 1]
  if (!process.argv.includes(`--${key}`) || !value) throw new Error(`--${key} is missing.`)
  return value
}

const input = option('input')
const output = option('output')
const version = option('version')

fs.rmSync(output, { force: true, recursive: true })
fs.mkdirSync(output, { recursive: true })

const sums: string[] = []
for (const [target, assets] of Object.entries(targets)) {
  const program = fs.readFileSync(path.join(input, `${name}-${target}`))
  // The archive holds no time and no file name, so equal programs have equal checksums.
  const archive = zlib.gzipSync(program, { level: 9 })
  for (const asset of assets) {
    const file = `${name}-${asset}.gz`
    fs.writeFileSync(path.join(output, file), archive)
    sums.push(`${new Bun.CryptoHasher('sha256').update(archive).digest('hex')}  ${file}\n`)
  }
}
fs.writeFileSync(path.join(output, 'SHA256SUMS'), sums.join(''))

// The installer of incur accepts only versions such as 0.0.1. This writes it for that version, and
// then puts the full version in its place.
if (!/^\d+\.\d+\.\d+(-\d+)?$/.test(version)) throw new Error(`Invalid version: ${version}`)
const base = version.replace(/-.*/, '')
let installer = Installer.generate({ name, repository, tag: `cli@${base}`, version: base }).shell
for (const [line, value] of [
  [`version='${base}'\n`, `version='${version}'\n`],
  [`tag='cli@${base}'\n`, `tag='cli@${version}'\n`],
] as const) {
  if (installer.split(line).length !== 2) throw new Error('The installer of incur changed.')
  installer = installer.replace(line, value)
}
fs.writeFileSync(path.join(output, 'install.sh'), installer, { mode: 0o755 })

for (const file of fs.readdirSync(output).sort())
  console.log(`${file} ${fs.statSync(path.join(output, file)).size}`)

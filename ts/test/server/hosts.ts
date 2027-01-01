// Starts the server in each host: the built command, and the handler in three
// runtimes.

import * as childProcess from 'node:child_process'
import * as fs from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import * as path from 'node:path'
import * as Command from '../command.js'
import { app, folder as own } from '../package.js'

export type Host = {
  readonly address: string
  readonly name: string
  /** Stops the host, and returns its exit code. */
  readonly stop: () => Promise<number | null>
}

/** The folder of the applications, beside the installed library. */
const folder = path.join(app, 'server')
const signals = ['SIGINT', 'SIGTERM'] as const

/** Runs a command, and waits until it prints its address. */
async function start(
  name: string,
  command: readonly [string, ...string[]],
  env: Readonly<Record<string, string>> = {},
): Promise<Host> {
  fs.mkdirSync(folder, { recursive: true })
  const [program, ...args] = command
  const child = childProcess.spawn(program, args, {
    cwd: folder,
    // A group of its own also ends the programs that this one starts.
    detached: true,
    env: { ...process.env, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const exited = new Promise<number | null>((resolve) =>
    child.on('close', resolve),
  )
  const kill = () => {
    if (child.exitCode === null && child.pid)
      process.kill(-child.pid, 'SIGTERM')
  }
  // A failed test or an interrupt ends this process early, and no server may
  // outlive it.
  const end = () => {
    kill()
    process.exit(1)
  }
  process.on('exit', kill)
  for (const signal of signals) process.once(signal, end)
  const stop = () => {
    process.off('exit', kill)
    for (const signal of signals) process.off(signal, end)
    kill()
    return exited
  }
  let output = ''
  const found = Promise.withResolvers<string>()
  // The pipes stay open, because a full pipe would stop the server.
  for (const stream of [child.stdout, child.stderr])
    stream.on('data', (part: Buffer) => {
      output += part
      const address = output.match(/http:\/\/[\w.]+:\d+/)?.[0]
      if (address) found.resolve(address)
    })
  child.on('error', found.reject)
  void exited.then(() => found.reject(new Error(`${name} stopped: ${output}`)))
  const timer = setTimeout(
    () => found.reject(new Error(`${name} is silent: ${output}`)),
    60_000,
  )
  try {
    return { address: await found.promise, name, stop }
  } catch (error) {
    await stop()
    throw error
  } finally {
    clearTimeout(timer)
  }
}

/** Starts the command line. It has no charts of an application. */
export const startNative = () =>
  start('native', [Command.binary, 'serve', '--port', '0'])

const apps = path.join(import.meta.dirname, 'apps')

/** Copies an application beside the installed library. */
function copy(name: string): void {
  fs.mkdirSync(folder, { recursive: true })
  fs.copyFileSync(path.join(apps, name), path.join(folder, name))
}

/**
 * Starts the real runtime of Cloudflare Workers on this computer. It deploys
 * nothing.
 */
export function startWorker(): Promise<Host> {
  copy('worker.ts')
  const config = {
    compatibility_date: '2026-12-01',
    main: 'worker.ts',
    name: 'sanguine-test',
  }
  fs.writeFileSync(
    path.join(folder, 'wrangler.json'),
    `${JSON.stringify(config)}\n`,
  )
  const wrangler = path.join(own, 'node_modules/.bin/wrangler')
  const options = [
    '--ip',
    '127.0.0.1',
    '--port',
    '0',
    '--show-interactive-dev-session=false',
  ]
  const env = { CI: '1', WRANGLER_SEND_METRICS: 'false' }
  return start('workerd', [wrangler, 'dev', ...options], env)
}

export function startNode(): Promise<Host> {
  // The oldest version of Node that the package accepts does not read
  // TypeScript.
  const code = stripTypeScriptTypes(
    fs.readFileSync(path.join(apps, 'node.ts'), 'utf8'),
  )
  fs.mkdirSync(folder, { recursive: true })
  fs.writeFileSync(path.join(folder, 'node.mjs'), code)
  return start('node', ['node', 'node.mjs'])
}

export function startBun(): Promise<Host> {
  copy('bun.ts')
  return start('bun', ['bun', 'bun.ts'])
}

/**
 * The milliseconds that all of the hosts can take to start on a busy machine.
 */
export const timeout = 60_000

/** Starts the command line first, and then the handler in each runtime. */
export const startEach = (): Promise<readonly Host[]> =>
  startAll([startNative, startWorker, startNode, startBun])

/** Starts several hosts at once. When one of them fails, none stays behind. */
export async function startAll(
  starts: readonly (() => Promise<Host>)[],
): Promise<readonly Host[]> {
  const results = await Promise.allSettled(starts.map((start) => start()))
  const hosts = results.flatMap((result) =>
    result.status === 'fulfilled' ? [result.value] : [],
  )
  const failed = results.find((result) => result.status === 'rejected')
  if (!failed) return hosts
  await stopAll(hosts)
  throw failed.reason
}

/** Stops the hosts, and returns their exit codes. */
export const stopAll = (hosts: readonly Host[]) =>
  Promise.all(hosts.map((host) => host.stop()))

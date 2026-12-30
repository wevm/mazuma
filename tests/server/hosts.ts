// Starts the server in each host: the built command, and the packed library in three runtimes.

import * as fs from 'node:fs'
import * as path from 'node:path'
import { install, root } from '../web/install.js'

export type Host = {
  readonly address: string
  readonly name: string
  readonly stop: () => Promise<number | null>
}

/** The application folder of the packed library. */
export const app = path.join(root, 'dist/server')

/** Runs a command, and waits until it prints its address. */
async function start(
  name: string,
  command: readonly string[],
  env: Readonly<Record<string, string>> = {},
): Promise<Host> {
  const child = Bun.spawn([...command], {
    cwd: app,
    // A group of its own also ends the programs that this one starts.
    detached: true,
    env: { ...process.env, ...env },
    stderr: 'pipe',
    stdin: 'ignore',
    stdout: 'pipe',
  })
  const kill = () => {
    if (child.exitCode === null) process.kill(-child.pid, 'SIGTERM')
  }
  const stop = async () => {
    kill()
    await child.exited
    return child.exitCode
  }
  // A failed test ends this process early, and no server may outlive it.
  process.on('exit', kill)
  let output = ''
  const found = Promise.withResolvers<string>()
  const read = async (stream: ReadableStream<Uint8Array>) => {
    for await (const part of stream) {
      output += new TextDecoder().decode(part)
      const address = output.match(/http:\/\/[\w.]+:\d+/)?.[0]
      if (address) found.resolve(address)
    }
  }
  // The pipes stay open, because a full pipe would stop the server.
  void read(child.stdout)
  void read(child.stderr)
  void child.exited.then(() => found.reject(new Error(`${name} stopped: ${output}`)))
  const timer = setTimeout(() => found.reject(new Error(`${name} is silent: ${output}`)), 60_000)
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
export function startNative(): Promise<Host> {
  return start('native', [path.join(root, 'dist/sanguine'), 'serve', '--port', '0'])
}

/** Installs the packed library with the application of this folder. */
export function prepare(): void {
  install(app)
  const source = path.join(import.meta.dir, 'app')
  fs.copyFileSync(path.join(source, 'worker.ts'), path.join(app, 'worker.ts'))
  // The oldest version of Node that the package accepts does not read TypeScript.
  const code = fs.readFileSync(path.join(source, 'node.ts'), 'utf8')
  const plain = new Bun.Transpiler({ loader: 'ts' }).transformSync(code)
  fs.writeFileSync(path.join(app, 'node.mjs'), plain)
  const config = { compatibility_date: '2026-12-01', main: 'worker.ts', name: 'sanguine-test' }
  fs.writeFileSync(path.join(app, 'wrangler.json'), `${JSON.stringify(config)}\n`)
}

/** Starts the real runtime of Cloudflare Workers on this computer. It deploys nothing. */
export function startWorker(): Promise<Host> {
  const command = [path.join(root, 'node_modules/.bin/wrangler'), 'dev', '--ip', '127.0.0.1']
  return start('workerd', [...command, '--port', '0', '--show-interactive-dev-session=false'], {
    CI: '1',
    WRANGLER_SEND_METRICS: 'false',
  })
}

export function startNode(): Promise<Host> {
  return start('node', ['node', 'node.mjs'])
}

/** Starts Bun in this process. */
export async function startBun(): Promise<Host> {
  const { Handler }: typeof import('@wevm/sanguine/server') = await import(
    path.join(app, 'node_modules/@wevm/sanguine/dist/server.js')
  )
  const server = Bun.serve({ fetch: Handler.create().fetch, hostname: '127.0.0.1', port: 0 })
  const stop = async () => {
    await server.stop(true)
    return 0
  }
  return { address: `http://127.0.0.1:${server.port}`, name: 'bun', stop }
}

/** Starts every host. The native server comes first, and then the Worker. */
export function startAll(): Promise<readonly Host[]> {
  return Promise.all([startNative(), startWorker(), startNode(), startBun()])
}

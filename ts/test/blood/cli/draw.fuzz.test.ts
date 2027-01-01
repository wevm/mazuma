import * as os from 'node:os'
import * as path from 'node:path'
import { expect, test } from 'vite-plus/test'
import * as Command from '../../fuzz/command.js'
import * as Search from '../../fuzz/search.js'
import * as Svg from '../../fuzz/svg.js'

// A chart of a normal size takes a few milliseconds.
const timeout = 5_000

let drawn = 0
/**
 * Returns what is wrong with an answer. The command draws an SVG, or fails with
 * a message.
 */
async function check(input: Command.Input): Promise<string | null> {
  const { code, error, out, signal } = await Command.run(input, timeout)
  if (signal === 'SIGKILL') return `no answer within ${timeout} ms`
  if (signal) return `crashed with ${signal}: ${error}`
  if (code === 1)
    return /message: ./.test(out) ? null : 'failed without a message'
  if (code !== 0) return `left with code ${code}: ${error}`
  drawn += 1
  return Svg.check(out)
}

const runs = Search.countOf(20_000)
const cases = Search.readCases<Command.Input>(
  path.join(import.meta.dirname, 'draw.fuzz'),
)
test.each(cases)(
  'the input $name that once failed draws or fails with a message',
  async (item) => {
    expect(await check(item.input)).toBeNull()
  },
)

test(
  `${runs} strange charts draw or fail with a message`,
  { timeout: 0 },
  async () => {
    const failures = await Search.search({
      check,
      make: Command.make,
      name: 'draw',
      runs,
      shrink: (input) => Command.shrink(input, check),
      workers: os.availableParallelism(),
    })
    expect(failures).toEqual([])
    expect(drawn).toBeGreaterThan(runs / 10)
  },
)

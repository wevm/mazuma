import { playwright } from '@vitest/browser-playwright'
import { defineConfig } from 'vitest/config'
import { commands } from './test/browser/commands.js'
import { isSource, packed } from './test/package.js'

// A file belongs to exactly one project. CI runs each project in its own job, and `core` takes
// every file that no other project names.
const browser = ['**/*.browser.test.{ts,tsx}']
const server = [
  'bindings/ts/src/handler.test.ts',
  'src/cli/serve.test.ts',
  'src/server/**/*.test.ts',
]
const web = ['bindings/ts/**/*.test.{ts,tsx}']
const ignored = ['**/node_modules/**', 'dist/**', '.agents/**']

const setupFiles = ['test/setup.ts']
const testTimeout = 60_000

// Animations and slow clients have limits in time, so the groups run one after the other.
export default defineConfig({
  test: {
    globalSetup: ['test/global_setup.ts'],
    projects: [
      {
        plugins: [packed()],
        test: {
          exclude: [...ignored, ...browser, ...server, ...web],
          include: ['**/*.test.{ts,tsx}'],
          name: 'core',
          sequence: { groupOrder: 1 },
          setupFiles,
          testTimeout,
        },
      },
      {
        plugins: [packed()],
        test: {
          exclude: [...ignored, ...browser, ...server],
          include: web,
          name: 'web',
          sequence: { groupOrder: 2 },
          setupFiles,
          testTimeout,
        },
      },
      {
        plugins: [packed()],
        test: {
          exclude: ignored,
          // Two copies of the Workers runtime can pick the same port, and clients need their time.
          fileParallelism: false,
          include: server,
          name: 'server',
          sequence: { groupOrder: 3 },
          setupFiles,
          testTimeout,
        },
      },
      {
        optimizeDeps: {
          exclude: ['@wevm/sanguine'],
          // Vite reloads the page of a running test when it finds a new dependency late.
          include: ['react', 'react-dom', 'react-dom/client', 'react/jsx-dev-runtime'],
        },
        plugins: [packed()],
        test: {
          browser: {
            commands,
            enabled: true,
            headless: true,
            instances: [{ browser: 'chromium' }, { browser: 'firefox' }, { browser: 'webkit' }],
            provider: playwright({ contextOptions: { deviceScaleFactor: 2, hasTouch: true } }),
            screenshotFailures: false,
            viewport: { height: 800, width: 688 },
          },
          exclude: ignored,
          // WebKit can hold its frames back for a third of a second, and a motion needs a few.
          expect: { poll: { timeout: 5_000 } },
          include: browser,
          name: isSource ? 'browser (source, not packed)' : 'browser',
          sequence: { groupOrder: 4 },
          setupFiles: ['test/browser/setup.ts'],
          testTimeout: 15_000,
        },
      },
    ],
  },
})

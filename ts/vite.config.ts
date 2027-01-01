import { defineConfig, type TestProjectInlineConfiguration } from 'vite-plus'
import { playwright } from 'vite-plus/test/browser-playwright'
import { commands } from './test/browser/commands.js'
import { packed } from './test/package.js'

// A file belongs to exactly one project, and CI runs each project in a job. The
// tests of the package lie in `src/`, and the ones of the core and of the
// command line in `test/blood/`.
const browser = ['src/**/*.browser.test.{ts,tsx}']
const server = [
  'src/server/hosts.test.ts',
  'test/blood/cli/serve.test.ts',
  'test/blood/server/**/*.test.ts',
]

/** Runs tests in Node. */
const inNode = (
  test: TestProjectInlineConfiguration['test'],
): TestProjectInlineConfiguration => ({
  plugins: [packed()],
  test: { setupFiles: ['test/setup.ts'], testTimeout: 60_000, ...test },
})

export default defineConfig({
  fmt: {
    singleQuote: true,
    semi: false,
    trailingComma: 'all',
    printWidth: 80,
    ignorePatterns: [
      // Uphill writes both.
      '.agents/uphill/rules.md',
      '.agents/uphill/uphill.baseline.yaml',
      'dist/**',
      'test/dist/**',
      // Charts, saved cases, and recordings.
      'src/**/*.fuzz/**',
      'test/blood/**/*.fuzz/**',
      'test/charts.json',
      'test/charts/**',
      'test/mistakes.json',
      'test/recharts/**/*.json',
      'test/theme.json',
      '**/tsconfig.json',
      '**/tsconfig.*.json',
      '**/package.json',
      '**/*.md',
    ],
  },
  lint: {
    plugins: ['eslint', 'typescript', 'unicorn', 'jsdoc'],
    jsPlugins: [
      { name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' },
      { name: 'jsdoc-js', specifier: 'eslint-plugin-jsdoc' },
      { name: 'tsdoc', specifier: 'eslint-plugin-tsdoc' },
    ],
    rules: {
      'vite-plus/prefer-vite-plus-imports': 'error',
      'no-console': ['error', { allow: ['log'] }],
      'jsdoc/check-access': 'error',
      'jsdoc/check-property-names': 'error',
      'jsdoc/check-tag-names': [
        'error',
        {
          definedTags: ['category', 'entrypointCategory', 'remarks'],
        },
      ],
      'jsdoc/empty-tags': 'error',
      'jsdoc/implements-on-classes': 'error',
      'jsdoc/no-defaults': 'error',
      'jsdoc/require-param-name': 'error',
      'jsdoc/require-property': 'error',
      'jsdoc/require-property-name': 'error',
      // Intentional: `& unknown` flattens computed types for inference.
      'typescript/no-redundant-type-constituents': 'off',
      // Error messages embed raw user input via template literals; the
      // resulting `[object Object]` / typeof-string output is acceptable.
      'typescript/no-base-to-string': 'off',
      'typescript/restrict-template-expressions': 'off',
    },
    overrides: [
      {
        files: ['src/**/*.{ts,tsx}'],
        rules: {
          'jsdoc-js/require-jsdoc': ['error', { publicOnly: true }],
          'jsdoc-js/require-description': 'error',
          // A private function needs no example. Its comment states what the
          // code cannot show.
          'jsdoc-js/require-example': [
            'error',
            {
              contexts: [
                'ExportNamedDeclaration > ClassDeclaration',
                'ExportNamedDeclaration > FunctionDeclaration',
                'ExportNamedDeclaration[declaration.type="VariableDeclaration"]',
              ],
            },
          ],
          // Disabled: example code inside @example blocks contains `{`/`}`,
          // `<->`, indented code fences, and twoslash directives like
          // `// @noErrors`, all of which TSDoc parses as syntax errors.
          'tsdoc/syntax': 'off',
        },
      },
      {
        // Neither internal helpers nor tests are public API, so the
        // public-documentation rules do not apply -- and `require-example`'s
        // autofix corrupts JSDoc on nested functions, which tests are full of.
        files: ['src/**/internal/**/*.ts', 'src/**/*.test.{ts,tsx}'],
        rules: {
          'jsdoc-js/require-jsdoc': 'off',
          'jsdoc-js/require-description': 'off',
          'jsdoc-js/require-example': 'off',
        },
      },
      {
        files: ['scripts/**', 'test/**'],
        rules: {
          'no-console': ['error', { allow: ['log', 'warn', 'error'] }],
        },
      },
    ],
    settings: {
      jsdoc: {
        ignoreInternal: true,
        ignorePrivate: true,
        tagNamePreference: {
          category: 'category',
          entrypointCategory: 'entrypointCategory',
        },
      },
    },
    options: {
      typeAware: true,
    },
    ignorePatterns: ['dist/**', 'test/dist/**'],
  },
  test: {
    globalSetup: ['test/global_setup.ts'],
    // Animations and slow clients have limits in time, so the groups run one
    // after the other.
    projects: [
      inNode({
        exclude: server,
        include: ['test/blood/**/*.test.ts', 'test/color.test.ts'],
        name: 'core',
        sequence: { groupOrder: 1 },
      }),
      inNode({
        // Two copies of the Workers runtime can pick the same port, and clients
        // need their time.
        fileParallelism: false,
        include: server,
        name: 'server',
        sequence: { groupOrder: 2 },
      }),
      inNode({
        exclude: [...browser, ...server],
        include: [
          'src/**/*.test.{ts,tsx}',
          'test/package.test.ts',
          'test/samples.test.ts',
        ],
        name: 'typescript',
        sequence: { groupOrder: 3 },
      }),
      {
        optimizeDeps: {
          exclude: ['@wevm/sanguine'],
          // Vite reloads the page of a running test when it finds a new
          // dependency late.
          include: [
            'react',
            'react-dom',
            'react-dom/client',
            'react/jsx-dev-runtime',
            'react/jsx-runtime',
          ],
        },
        plugins: [packed()],
        test: {
          browser: {
            commands,
            enabled: true,
            headless: true,
            instances: [
              { browser: 'chromium' },
              { browser: 'firefox' },
              { browser: 'webkit' },
            ],
            provider: playwright({
              contextOptions: { deviceScaleFactor: 2, hasTouch: true },
            }),
            screenshotFailures: false,
            viewport: { height: 800, width: 688 },
          },
          // WebKit can hold its frames back for a third of a second, and a
          // motion needs a few.
          expect: { poll: { timeout: 5_000 } },
          include: browser,
          name: 'typescript-browser',
          sequence: { groupOrder: 4 },
          setupFiles: ['test/browser/setup.ts'],
          testTimeout: 15_000,
        },
      },
    ],
  },
})

/** @module What the metrics of the TypeScript pack measure in this package. */
import * as fs from 'node:fs'

const { name } = JSON.parse(fs.readFileSync('package.json', 'utf8'))

/** The parts of the usual charts. Their targets are close to the sizes of today. */
const parts = [
  'arc',
  'bar',
  'hydrate',
  'keys',
  'line',
  'mount',
  'render',
  'tooltip',
]

export default {
  hot: [
    ...parts.map((part) => `${name}:${part}`),
    `${name}/react:Bar`,
    `${name}/react:Chart`,
  ],
}

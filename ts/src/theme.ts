/** @module The look of a chart. The colors follow Apple's Human Interface Guidelines. */
import type { Theme } from './internal/types.js'

/**
 * The palette omits indigo and purple. A reader with color blindness cannot tell them from blue.
 */
export const preset: Theme = {
  background: ['#ffffff', '#1c1c1e'],
  baseline: ['#c6c6c8', '#48484a'],
  font:
    "-apple-system, BlinkMacSystemFont, system-ui, 'Segoe UI', Roboto, 'Helvetica Neue', " +
    'sans-serif',
  grid: ['#3c3c4321', '#54545880', 0.13, 0.5],
  label: ['#000000', '#ffffff'],
  quiet: ['#6c6c70', '#aeaeb2'],
  series: [
    ['#0088ff', '#0091ff'],
    ['#ff8d28', '#ff9230'],
    ['#00c8b3', '#00dac3'],
    ['#ff2d55', '#ff375f'],
    ['#ffcc00', '#ffd600'],
  ],
}

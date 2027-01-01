import { expect, test } from 'vite-plus/test'
import * as Color from './color.js'

// The pairs of Sharma, Wu, and Dalal find most mistakes in the formula of the
// distance.
test.each([
  [[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425],
  [[50, -1.3802, -84.2814], [50, 0, -82.7485], 1.0],
  [[50, 2.5, 0], [50, 0, -2.5], 4.3065],
  [[60.2574, -34.0099, 36.2677], [60.4626, -34.1751, 39.4387], 1.2644],
  [[22.7233, 20.0904, -46.694], [23.0331, 14.973, -42.5619], 2.0373],
  [[2.0776, 0.0795, -1.135], [0.9033, -0.0636, -0.5514], 0.9082],
] as const)('the distance of %j and %j is %f', (first, second, expected) => {
  expect(Color.distance(first, second)).toBeCloseTo(expected, 4)
})

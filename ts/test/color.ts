// Color science for the rules of a theme: contrast, color blindness, and color
// difference.

export type Rgb = readonly [red: number, green: number, blue: number]

/** Reads `#RRGGBB` as numbers from 0 to 1. */
export function parse(text: string): Rgb {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((at) => {
    return Number.parseInt(text.slice(at, at + 2), 16) / 255
  })
  return [red, green, blue]
}

const map = (color: Rgb, run: (value: number, i: number) => number): Rgb => [
  run(color[0], 0),
  run(color[1], 1),
  run(color[2], 2),
]

const toLinear = (color: Rgb) =>
  map(color, (value) =>
    value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
  )

const fromLinear = (color: Rgb) =>
  map(color, (value) => {
    const kept = Math.max(0, Math.min(value, 1))
    return kept <= 0.0031308 ? kept * 12.92 : 1.055 * kept ** (1 / 2.4) - 0.055
  })

type Matrix = readonly [Rgb, Rgb, Rgb]

const multiply = (matrix: Matrix, color: Rgb) =>
  map(color, (_, i) => {
    const row = matrix[i as 0 | 1 | 2]
    return row[0] * color[0] + row[1] * color[1] + row[2] * color[2]
  })

/** Puts a color with an opacity on a solid color. */
export const cover = (under: Rgb, over: Rgb, opacity: number) =>
  map(
    under,
    (value, i) => value + ((over[i as 0 | 1 | 2] ?? 0) - value) * opacity,
  )

/** Returns the contrast of WCAG 2.2, from 1 to 21. */
export function contrast(a: Rgb, b: Rgb): number {
  const [low = 0, high = 0] = [a, b]
    .map((color) => {
      const [red, green, blue] = toLinear(color)
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue
    })
    .sort((x, y) => x - y)
  return (high + 0.05) / (low + 0.05)
}

// The strongest form of each type. See Machado, Oliveira, and Fernandes, "A
// Physiologically-based Model for Simulation of Color Vision Deficiency", 2009,
// table 1.
const deficiencies: Readonly<Record<string, Matrix>> = {
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
}

/** The ways of seeing that the rules cover. */
export const visions: Readonly<Record<string, (color: Rgb) => Rgb>> = {
  ...Object.fromEntries(
    Object.entries(deficiencies).map(([name, matrix]) => {
      return [
        name,
        (color: Rgb) => fromLinear(multiply(matrix, toLinear(color))),
      ]
    }),
  ),
  usual: (color) => color,
}

const toXyz: Matrix = [
  [0.4123908, 0.3575843, 0.1804808],
  [0.212639, 0.7151687, 0.0721923],
  [0.0193308, 0.1191948, 0.9505322],
]
const white: Rgb = [0.9504559, 1, 1.0890578]

export type Lab = readonly [lightness: number, a: number, b: number]

function toLab(color: Rgb): Lab {
  const xyz = multiply(toXyz, toLinear(color))
  const [x, y, z] = map(xyz, (value, i) => {
    const share = value / white[i as 0 | 1 | 2]
    return share > 216 / 24389
      ? Math.cbrt(share)
      : (share * 24389) / 27 / 116 + 16 / 116
  })
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}

const radians = Math.PI / 180

/** Returns how different two colors look, as their CIEDE2000 distance. */
export const difference = (first: Rgb, second: Rgb) =>
  distance(toLab(first), toLab(second))

/**
 * Returns the CIEDE2000 distance of two colors in CIELAB. See Sharma, Wu, and
 * Dalal, 2005.
 */
export function distance(first: Lab, second: Lab): number {
  const [l1, a1, b1] = first
  const [l2, a2, b2] = second
  const middle = ((Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2) ** 7
  const g = 0.5 * (1 - Math.sqrt(middle / (middle + 25 ** 7)))
  const [p1, p2] = [a1 * (1 + g), a2 * (1 + g)]
  const [c1, c2] = [Math.hypot(p1, b1), Math.hypot(p2, b2)]
  const angle = (b: number, a: number) =>
    a || b ? (Math.atan2(b, a) / radians + 360) % 360 : 0
  const [h1, h2] = [angle(b1, p1), angle(b2, p2)]
  const turn = c1 * c2 === 0 ? 0 : ((h2 - h1 + 540) % 360) - 180
  const dh = 2 * Math.sqrt(c1 * c2) * Math.sin((turn / 2) * radians)
  const sum = h1 + h2
  const h =
    c1 * c2 === 0 ? sum : Math.abs(h1 - h2) <= 180 ? sum / 2 : (sum + 360) / 2
  const wave = (factor: number, shift: number) =>
    Math.cos((factor * h + shift) * radians)
  const t =
    1 -
    0.17 * wave(1, -30) +
    0.24 * wave(2, 0) +
    0.32 * wave(3, 6) -
    0.2 * wave(4, -63)
  const l = ((l1 + l2) / 2 - 50) ** 2
  const c = (c1 + c2) / 2
  const sl = 1 + (0.015 * l) / Math.sqrt(20 + l)
  const sc = 1 + 0.045 * c
  const sh = 1 + 0.015 * c * t
  const bend = Math.exp(-(((h - 275) / 25) ** 2)) * 30
  const rt =
    -2 * Math.sqrt(c ** 7 / (c ** 7 + 25 ** 7)) * Math.sin(2 * bend * radians)
  const parts = [(l2 - l1) / sl, (c2 - c1) / sc, dh / sh] as const
  return Math.sqrt(
    parts[0] ** 2 + parts[1] ** 2 + parts[2] ** 2 + rt * parts[1] * parts[2],
  )
}

/**
 * Returns the smallest difference between two colors of a list, in every way of
 * seeing.
 */
export function least(colors: readonly Rgb[]) {
  let found = {
    first: 0,
    second: 0,
    value: Number.POSITIVE_INFINITY,
    vision: 'usual',
  }
  for (const [vision, see] of Object.entries(visions)) {
    const seen = colors.map(see)
    for (const [i, first] of seen.entries())
      for (const [k, second] of seen.entries()) {
        const value =
          i < k ? difference(first, second) : Number.POSITIVE_INFINITY
        if (value < found.value) found = { first: i, second: k, value, vision }
      }
  }
  return found
}

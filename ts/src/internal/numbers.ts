/** @module Numbers as text. Every number in the output passes through this module. */

/**
 * Writes a value. Without `places`, it stands in a text, and shows the decimals that it has. With
 * `isTick`, it stands on an axis, and `places` is the count of decimals that the step needs.
 */
export type Format = (
  value: number,
  places?: number,
  isTick?: boolean,
) => string

export function clamp(value: number, least: number, most: number): number {
  return Math.min(Math.max(value, least), most)
}

/** Returns an exact power of ten. Engines disagree about the last digit of `10 ** exponent`. */
export function power(exponent: number): number {
  return Number(`1e${exponent}`)
}

/** Returns the exponent of a value, as it is or after a rounding to some decimals. */
export function decade(value: number, digits?: number): number {
  return Number(value.toExponential(digits).replace(/.*e/, ''))
}

/** Writes a pixel with two decimals at most. */
export function px(value: number): string {
  return `${(Math.sign(value) * Math.round(Math.abs(value) * 100)) / 100}`
}

/** Writes a cell of the data as a name. A number keeps all of its digits, without a comma. */
export function text(cell: unknown): string {
  return `${cell ?? ''}`
}

/** The largest number that a double holds with every unit. */
const exact = 9e15

/** Writes a number with commas between thousands. A whole number ends with the point. */
function digitsOf(value: number, places: number): string {
  const size = Math.abs(value)
  while (places && size * power(places) > exact) places--
  // The digits of a whole number are exact, and a division could change the last one.
  const digits = `${Math.round(size * power(places))}`.padStart(places + 1, '0')
  const at = digits.length - places
  const sign = value < 0 && Number(digits) ? '-' : ''
  return `${sign}${digits.slice(0, at).replace(/\B(?=(...)+$)/g, ',')}.${digits.slice(at)}`
}

/** Writes a number for a reader. Its decimals end before their last zeros. */
export function write(value: number, places: number, unit = ''): string {
  const size = Math.abs(value)
  if (size > exact || (size && size < 1e-6)) {
    // No plain form can show the value, so it has an exponent such as `1.5e-9`.
    // The double of 9.95e-10 lies just below the half, and one step upward makes it round up.
    const exponent = decade(size * 1.0000000000000002, 1)
    value /= power(exponent)
    places = 1
    unit = 'e' + exponent + unit
  }
  return digitsOf(value, places).replace(/\.?0*$/, '') + unit
}

/** Writes a number with a fixed count of decimals. */
export function fixed(value: number, places: number, unit = ''): string {
  if (Math.abs(value) > exact) return write(value, places, unit)
  return digitsOf(value, places).replace(/\.$/, '') + unit
}

/** Writes a value with a short unit, such as `1.5K`. */
export function compact(value: number, places: number): string {
  const unit = clamp(Math.floor(decade(value) / 3), 0, 4)
  return write(
    value / power(unit * 3),
    Math.min(places + unit * 3, 12),
    'KMBT'[unit - 1],
  )
}

/** Writes all digits in a text, and short units on an axis. */
export function plain(
  value: number,
  places?: number,
  isTick?: boolean,
): string {
  return isTick
    ? compact(value, places!)
    : write(value, Math.abs(value) < 1 ? 6 : 2)
}

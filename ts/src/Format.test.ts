import { Format } from '@wevm/sanguine'
import { describe, expect, test } from 'vite-plus/test'

/** Returns what a call throws. */
function catchError(run: () => unknown): unknown {
  try {
    run()
  } catch (error) {
    return error
  }
  return undefined
}

describe('number', () => {
  test('a pattern writes a sign, commas, decimals, and a unit', () => {
    expect(Format.number('$,.2f')(1234.5)).toBe('$1,234.50')
    expect(Format.number('.0%')(0.25)).toBe('25%')
    expect(Format.number('$~s')(1500)).toBe('$1.5K')
  })

  test('another pattern is a mistake with its text', () => {
    expect(() => Format.number('0.00')).toThrowErrorMatchingInlineSnapshot(
      `[Format.InvalidPatternError: '0.00' is no pattern such as '$,.2f', '.0%', or '~s'.]`,
    )
    const error = catchError(() => Format.number('0.00'))
    expect(error).toBeInstanceOf(Format.InvalidPatternError)
    expect(error).toMatchObject({ pattern: '0.00' })
  })
})

describe('date', () => {
  test('a pattern writes the parts of a date in UTC', () => {
    const time = Date.UTC(2026, 11, 30, 9, 5)
    expect(Format.date('%a %b %e, %Y at %H:%M')(time)).toBe(
      'Wed Dec 30, 2026 at 09:05',
    )
  })

  test('another pattern is a mistake with its text', () => {
    expect(() => Format.date('%q')).toThrowErrorMatchingInlineSnapshot(
      `[Format.InvalidPatternError: '%q' is no pattern such as '%b %d'.]`,
    )
  })
})

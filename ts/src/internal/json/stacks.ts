/** @module Stacks in chart files. */
import * as Offset from '../../Offset.js'
import * as Stack from '../../Stack.js'
import * as Reader from './reader.js'

const offsets = {
  center: Offset.center,
  percent: Offset.percent,
  sign: Offset.sign,
  wiggle: Offset.wiggle,
  zero: Offset.zero,
}

/**
 * Reads where a stack starts. Every mark knows the key, and those without a
 * stack ignore it.
 */
export function offsetOf(own: Reader.Reader): Offset.Offset | undefined {
  return Reader.choice(
    own,
    'offset',
    offsets,
    'expected center, percent, sign, wiggle, or zero',
  )
}

/**
 * Reads how the parts of one position add up. `beside` is the field that
 * separates them.
 */
export function read(
  own: Reader.Reader,
  beside?: string,
): Stack.Stack | undefined {
  const { stack: name } = own.value
  const offset = offsetOf(own)
  const isNamed = typeof name === 'string'
  if (name !== undefined && !isNamed && typeof name !== 'boolean')
    throw new Reader.FileError({
      path: own.place('stack'),
      reason: 'expected true, false, or a name',
    })
  const isStacked = isNamed || name
  if (offset === undefined && isStacked === undefined && beside === undefined)
    return undefined
  return Stack.create({
    beside,
    isStacked: isStacked ?? true,
    name: isStacked ? `stack\n${isNamed ? name : 'stack'}` : undefined,
    offset,
  })
}

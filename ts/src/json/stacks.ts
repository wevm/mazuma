/** @module Stacks in chart files. */
import {
  center,
  percent,
  sign,
  type Stack,
  stack,
  wiggle,
  zero,
} from '../stack.js'
import * as Reader from './reader.js'

const offsets = { center, percent, sign, wiggle, zero }

/** Reads where a stack starts. Every mark knows the key, and those without a stack ignore it. */
export function offsetOf(own: Reader.Reader) {
  return Reader.choice(
    own,
    'offset',
    offsets,
    'expected center, percent, sign, wiggle, or zero',
  )
}

/** Reads how the parts of one position add up. `beside` is the field that separates them. */
export function read(own: Reader.Reader, beside?: string): Stack | undefined {
  const { stack: name } = own.value
  const offset = offsetOf(own)
  const isNamed = typeof name === 'string'
  if (name !== undefined && !isNamed && typeof name !== 'boolean')
    throw new Reader.FileError(
      own.place('stack'),
      'expected true, false, or a name',
    )
  const isStacked = isNamed || name
  if (offset === undefined && isStacked === undefined && beside === undefined)
    return undefined
  return stack({
    beside,
    isStacked: isStacked ?? true,
    name: isNamed ? `stack\n${name}` : isStacked ? 'stack\nstack' : undefined,
    offset,
  })
}

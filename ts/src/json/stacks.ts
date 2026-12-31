/** @module Stacks in chart files. */
import { center, percent, sign, type Stack, stack, wiggle, zero } from '../stack.js'
import * as Reader from './reader.js'

const offsets = { center, percent, sign, wiggle, zero }

/** Reads how the parts of one position add up. `beside` is the field that separates them. */
export function read(own: Reader.Reader, beside?: string): Stack | undefined {
  const { stack: name } = own.value
  const offset = Reader.choice(own, 'offset', offsets)
  const isNamed = typeof name === 'string'
  const isStacked = isNamed ? true : Reader.flag(own, 'stack')
  if (offset === undefined && isStacked === undefined && beside === undefined) return undefined
  return stack({
    beside,
    isStacked: isStacked ?? true,
    name: isNamed ? `stack\n${name}` : isStacked ? 'stack\nstack' : undefined,
    offset,
  })
}

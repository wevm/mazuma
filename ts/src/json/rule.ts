/** @module Rules in chart files. */
import { type Channel, rule as mark } from '../marks/rule.js'
import { note } from '../note.js'
import * as Marks from './marks.js'
import { fillOf, lookOf } from './paints.js'
import * as Reader from './reader.js'
import type { Registration } from './registry.js'

export const rule: Registration = {
  marks: {
    rule: {
      keys: 'align cap label',
      read({ axis, data, isUpright, own }, { theme }) {
        const { data: rows, fill, label } = own.value
        if (typeof fill === 'string')
          throw new Reader.FileError(own.place('fill'), 'a rule takes a color or a series')
        const words = typeof label === 'boolean' ? undefined : Reader.text(own, 'label')
        if (words?.includes('{'))
          throw new Reader.FileError(own.place('label'), 'expected words without a template')
        const channel = (key: string) => own.value[key] as Channel | undefined
        return mark({
          align: Reader.name(own, 'align', ['end', 'middle', 'start']),
          axis,
          cap: Reader.number(own, 'cap', 0, 4096),
          data: rows === undefined ? undefined : data,
          fill: fillOf(own, theme) as Exclude<ReturnType<typeof fillOf>, string>,
          isUpright,
          label: label === true || words !== undefined ? note(words || undefined) : undefined,
          look: lookOf(own, theme),
          x: channel('x'), x1: channel('x1'), x2: channel('x2'),
          y: channel('y'), y1: channel('y1'), y2: channel('y2'),
        })
      },
    },
  },
}

/** @module Rules in chart files. */
import * as Label from '../../Label.js'
import * as Mark from '../../Mark.js'
import * as Rule from '../../Rule.js'
import type { Channel } from '../spots.js'
import { optionsOf } from './labels.js'
import * as Marks from './marks.js'
import { fillOf, lookOf } from './paints.js'
import * as Reader from './reader.js'
import type { Registration } from './registry.js'

/** Reads the rules of a file. */
export const rule: Registration = {
  marks: {
    rule: {
      keys: `${Marks.shaped} align cap label`,
      read({ axis, data, isUpright, own }, { theme }) {
        const { data: rows } = own.value
        const words = optionsOf(own, data)
        const channel = (key: string) => own.value[key] as Channel | undefined
        // A list of fields has a rule for each of them.
        const listOf = (key: string) =>
          [own.value[key]].flat() as readonly (Channel | undefined)[]
        const [xs, ys] = [listOf('x'), listOf('y')]
        const steps = Array.from(
          { length: Math.max(xs.length, ys.length) },
          (_, i) => ({
            x: xs[i] ?? xs.at(-1),
            y: ys[i] ?? ys.at(-1),
          }),
        )
        const options = {
          align: Reader.name(own, 'align', ['end', 'middle', 'start']),
          axis,
          cap: Reader.number(own, 'cap', 0, 4096),
          data: rows === undefined ? undefined : data,
          fill: fillOf(own, theme) as Exclude<
            ReturnType<typeof fillOf>,
            string
          >,
          isUpright,
          label: words && Label.note(words.text, words),
          look: lookOf(own, theme),
          x1: channel('x1'),
          x2: channel('x2'),
          y1: channel('y1'),
          y2: channel('y2'),
        }
        const marks = steps.map((step) => ({
          mark: Rule.create({ ...options, ...step }),
        }))
        const [first] = marks
        return first && !marks[1] ? first.mark : Mark.layered(...marks)
      },
    },
  },
}

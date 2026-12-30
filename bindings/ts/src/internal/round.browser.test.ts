import { type Active, type Chart, mount } from '@wevm/sanguine'
import { describe, expect, test } from 'vitest'
import { commands, userEvent } from 'vitest/browser'
import * as Reader from '../../../../test/browser/reader.js'
import * as Recordings from '../../../../test/browser/recordings.js'

/** Shows a chart, and returns it after its first drawing. */
async function show(chart: Chart, options: mount.Options = {}) {
  const instance = mount(Reader.addElement(), chart, options)
  Reader.onClose(instance.destroy)
  await instance.ready
  return instance
}

/** Returns the title and the numbers that the reader sees. */
const read = (active: Active | null) =>
  active && { title: active.title, values: active.items.map((item) => item.value) }

describe('the recorded examples', () => {
  test.each(Recordings.pointed)('a pointer on %s finds the value of Recharts', async (name) => {
    const { chart, recorded } = Recordings.read(name)
    const instance = await show(chart)
    for (const hover of recorded.hovers) {
      const expected = Recordings.parse(hover.tooltip)
      if (!expected) continue
      await Reader.point(hover.x / recorded.width, hover.y / recorded.height)
      await expect.poll(() => read(instance.active())?.values[0]).toBe(expected.values[0])
      const { title, values } = read(instance.active())!
      expect(values.slice(0, expected.values.length)).toEqual(expected.values)
      // Recharts counts the rows of these examples, because their marks have no names.
      const name = expected.title.replace(' - ', ' → ')
      if (!/^\d$/.test(name)) expect(title).toBe(name)
    }
  })

  test.each(Recordings.pressed)('the keys move through %s as in Recharts', async (name) => {
    const { chart, recorded } = Recordings.read(name)
    const instance = await show(chart)
    for (const { key, tooltip } of recorded.keys) {
      await userEvent.keyboard(`{${key || 'Tab'}}`)
      const { values } = Recordings.parse(tooltip)!
      expect(read(instance.active())?.values.slice(0, values.length)).toEqual(values)
    }
  })

  test('a click opens the branch that Recharts opens', async () => {
    const { chart, recorded } = Recordings.read('TreeMap__NestedTreemap')
    const marks = chart.marks.map((mark) => ({ ...mark, drill: true, label: true })) as never
    // The names above the marks take 24 pixels.
    const height = recorded.height + 24
    for (const click of recorded.clicks ?? []) {
      const instance = await show({ ...chart, height, marks })
      await Reader.click(click.x / recorded.width, (click.y + 24) / height)
      await expect.poll(Reader.texts).toContain('›')
      expect(Reader.texts().slice(0, 3)).toEqual(['All', '›', click.crumbs])
      instance.destroy()
      document.body.replaceChildren()
    }
  })

  test('a click fades the other rings, and a second click ends this', async () => {
    const name = 'RadialBarChart__RadialBarChartClickToFocusLegendExample'
    const { chart, recorded } = Recordings.read(name)
    let focus: string | undefined
    const paint = (): Chart => {
      const style = ({ datum }: { readonly datum?: { readonly [key: string]: unknown } }) => {
        return { opacity: focus && focus !== datum?.['label'] ? 0.2 : 1 }
      }
      return { ...chart, marks: chart.marks.map((mark) => ({ ...mark, style })) as never }
    }
    const instance = await show(paint(), {
      onClick(active) {
        focus = focus === active.title ? undefined : active.title
        void instance.update(paint())
      },
    })
    const opacities = () =>
      [...document.querySelectorAll('.sanguine>svg>path[style]')].map((ring) =>
        Number(getComputedStyle(ring).opacity),
      )
    for (const click of recorded.clicks ?? []) {
      // Recharts ignores a click on the pale part of a ring.
      const wanted = click.shapes.filter((shape) => shape.of.startsWith('sector radial-bar-sector'))
      const expected = wanted.map((shape) => shape.opacity ?? 1)
      if (!expected.includes(0.2)) continue
      await Reader.click(click.x / recorded.width, click.y / recorded.height)
      await expect.poll(opacities).toEqual(expected)
      await Reader.click(click.x / recorded.width, click.y / recorded.height)
      await expect.poll(opacities).toEqual(expected.map(() => 1))
    }
  })
})

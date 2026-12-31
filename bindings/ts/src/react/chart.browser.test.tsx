import * as React from 'react'
import { expect, test } from 'vitest'
import { commands, page, userEvent } from 'vitest/browser'
import type { Moving, Zoomed } from '@wevm/sanguine'
import * as Pointer from '../../../../test/browser/pointer.js'
import * as Reader from '../../../../test/browser/reader.js'
import { Goals } from '../../../../test/react/goals.js'
import { Parts } from '../../../../test/react/parts.js'
import { Progress } from '../../../../test/react/progress.js'
import { Revenue } from '../../../../test/react/revenue.js'
import { Window } from '../../../../test/react/window.js'

test('a chart draws in the browser and takes new data', async () => {
  await Reader.render(<Revenue />)
  await Reader.point(0.12)
  await Reader.reads('Jan$41,200')

  await page.getByText('Add May').click()
  await Reader.point(0.8)
  await Reader.reads('May$61,200')

  await userEvent.keyboard('{Shift>}{Tab}{/Shift}')
  expect(Reader.find('.sg-panel').textContent).toMatch(/Jan|May/)
})

test('an application holds the range of a chart, and a part of the chart reads it', async () => {
  const events: Zoomed[] = []
  await Reader.render(<Window onZoom={(zoomed) => events.push(zoomed)} />)
  const words = () => document.querySelector('#weeks')?.textContent
  await expect.poll(words).toBe('W3 to W12')

  // The application sends each range back while the drag goes on.
  const grip = Reader.find('.sg-grip').getBoundingClientRect()
  const root = Reader.find('.sanguine').getBoundingClientRect()
  const at = [grip.left + 22 - root.left, grip.top + 22 - root.top] as const
  await Pointer.drag('.sanguine', at, [at[0] + 90, at[1]])
  await expect.poll(() => events.at(-1)?.isMoving).toBe(false)
  const first = events.at(-1)!.x![0]
  expect(first).toBeGreaterThan(4)
  await Reader.wait(300)
  const count = events.length
  await Reader.wait(200)
  expect(events).toHaveLength(count)

  await page.getByText('Last weeks').click()
  await expect.poll(words).toBe('W16 to W20')
  await page.getByText('Draw again').click()
  await expect.poll(() => Reader.texts()[0]).toBe('Orders 1')
  expect(words()).toBe('W16 to W20')
  await commands.clickAt('#weeks', 0.5, 0.5)
  await expect.poll(words).toBe('W2 to W5')
})

test('elements of an application replace shapes in a chart that the browser draws', async () => {
  await commands.setMedia({ colorScheme: 'light' })
  await Reader.render(<Goals />)
  await expect.poll(() => document.querySelectorAll('.sanguine>svg .flag').length).toBe(4)

  const fill = () => getComputedStyle(document.querySelectorAll('.sanguine>svg>path')[2]!).fill
  expect(fill()).toBe('rgb(48, 164, 108)')
  await commands.setMedia({ colorScheme: 'dark' })
  expect(fill()).toBe('rgb(61, 214, 140)')
})

test('round charts take a style, a shape, and a click from an application', async () => {
  await Reader.render(<Parts />)
  await expect.poll(() => document.querySelectorAll('.sanguine').length).toBe(4)
  await Reader.isStill()
  await commands.point('#fees .sanguine', 0.7, 0.6)
  await expect.poll(() => Reader.find('#slice').textContent).toBe('Card')

  const slices = () =>
    [...document.querySelectorAll('#fees .sanguine>svg:first-of-type>path')].map((slice) =>
      Number(getComputedStyle(slice).opacity),
    )
  await commands.clickAt('#fees .sanguine', 0.7, 0.6)
  await expect.poll(slices).toEqual([1, 0.25, 0.25])
  expect(document.querySelectorAll('#stages .own')).toHaveLength(1)

  const names = () =>
    [...document.querySelectorAll('#modules .sanguine>svg>text')].map((text) => text.textContent)
  await commands.clickAt('#modules .sanguine', 0.2, 0.6)
  await expect.poll(names).toContain('›')
  // The other chart draws again, and the branch stays open.
  await commands.clickAt('#fees .sanguine', 0.35, 0.8)
  await expect.poll(slices).toEqual([0.25, 1, 0.25])
  expect(names()).toContain('›')
})

test('elements of an application move with the data, and leave with their rows', async () => {
  const events: Moving[] = []
  const errors: unknown[] = []
  const { error } = console
  console.error = (...words) => errors.push(words)
  Reader.onClose(() => Object.assign(console, { error }))
  await Reader.render(
    <React.StrictMode>
      <Progress onMotion={(moving) => events.push(moving)} />
    </React.StrictMode>,
  )
  const columns = () => [...document.querySelectorAll<SVGRectElement>('.sanguine .column')]
  const heights = () => columns().map((column) => column.height.baseVal.value)
  // Strict mode starts the chart twice. The second start can come before the first drawing.
  await expect.poll(() => columns().length).toBe(3)
  await expect.poll(() => events.at(-1)?.isMoving).toBe(false)
  expect(events.every(({ isEntry }) => isEntry)).toBe(true)
  expect(columns().map((column) => column.getAttribute('opacity'))).toEqual(['1', '1', '1'])
  const [january, february] = heights()
  events.length = 0
  expect(february).toBeCloseTo(january! * 2, 0)

  Reader.find<HTMLElement>('button').click()
  await expect.poll(() => events.length, { interval: 4 }).toBe(1)
  // The bar of January closes beside the two that stay.
  await Reader.nextFrame()
  expect(columns()).toHaveLength(3)
  await expect.poll(() => events.length).toBe(2)
  await expect.poll(() => columns().length).toBe(2)
  expect(heights()[0]).toBeCloseTo(february!, 0)
  expect(errors).toEqual([])
})

import { expect, test } from 'vitest'
import { commands, page, userEvent } from 'vitest/browser'
import * as Reader from '../../../../test/browser/reader.js'
import { Goals } from '../../../../test/react/goals.js'
import { Parts } from '../../../../test/react/parts.js'
import { Revenue } from '../../../../test/react/revenue.js'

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

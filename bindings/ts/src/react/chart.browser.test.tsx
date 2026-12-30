import { expect, test } from 'vitest'
import { commands, page, userEvent } from 'vitest/browser'
import * as Reader from '../../../../test/browser/reader.js'
import { Goals } from '../../../../test/react/goals.js'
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

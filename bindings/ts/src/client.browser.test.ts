import { expect, test } from 'vitest'
import { commands, page, userEvent } from 'vitest/browser'
import * as Reader from '../../../test/browser/reader.js'
import { people, revenue, visits } from '../../../test/examples.js'

test('the value changes at once and the panel glides to its place without a bounce', async () => {
  await Reader.serve(revenue)
  await Reader.point(0.12)
  const start = await Reader.rests()

  const { lefts, text } = await Reader.record(0.8, 40)
  expect(text).toBe('Apr$49,800')
  expect(lefts[0]).toBe(start)

  const end = await Reader.rests()
  expect(lefts.some((left) => left > start + 1 && left < end - 1)).toBe(true)
  for (const [i, left] of lefts.entries()) {
    expect(left).toBeGreaterThanOrEqual((lefts[i - 1] ?? start) - 0.05)
    expect(left).toBeLessThanOrEqual(end + 0.05)
  }
})

test('a new target in the middle of a glide continues from the current place', async () => {
  await Reader.serve(revenue)
  await Reader.point(0.12)
  await Reader.rests()

  const first = await Reader.record(0.8, 4)
  const second = await Reader.record(0.12, 2)
  const gap = Math.abs(second.lefts[0]! - first.lefts.at(-1)!)
  expect(gap).toBeLessThan(0.05)
  expect(second.text).toBe('Jan$41,200')
})

test('reduced motion moves the panel without a glide', async () => {
  await commands.setMedia({ reducedMotion: 'reduce' })
  await Reader.serve(revenue)
  await Reader.point(0.12)
  const start = await Reader.rests()

  const { lefts } = await Reader.record(0.8, 3)
  expect(lefts[0]).toBe(await Reader.rests())
  expect(lefts[0]).toBeGreaterThan(start + 100)
})

test('the points of two lines stay on their lines while they travel', async () => {
  await Reader.serve(visits)
  await Reader.point(0.12)
  await Reader.reads('Mondirect12search30')
  await Reader.rests()

  const read = (selector: string, name: string) =>
    [...document.querySelectorAll(selector)].map((shape) => shape.getAttribute(name) ?? '')
  Reader.jump(0.85, 0.5)
  const frames: string[][] = []
  for (let frame = 0; frame < 12; frame++) {
    await Reader.nextFrame()
    frames.push(read('.sg-points>path', 'transform'))
  }

  const lines = read('.sanguine>svg>path[fill="none"]', 'd').map(Reader.sample)
  expect(lines).toHaveLength(2)
  for (const frame of frames) {
    expect(frame).toHaveLength(2)
    for (const [i, transform] of frame.entries()) {
      const [x = 0, y = 0] = transform.match(/[\d.]+/g)?.map(Number) ?? []
      const distances = lines[i]!.map((at) => Math.hypot(at[0] - x, at[1] - y))
      expect(Math.min(...distances), `${transform} is not on line ${i}`).toBeLessThan(0.2)
    }
  }
  // Equal places would mean that the points do not travel.
  expect(new Set(frames.map((frame) => frame[0])).size).toBeGreaterThan(3)
})

test('the keyboard reaches every value, opens one, and leaves the chart', async () => {
  const { events } = await Reader.serve(revenue)
  for (const [key, text] of [
    ['Tab', 'Jan$41,200'],
    ['ArrowRight', 'Feb$38,900'],
    ['End', 'Apr$49,800'],
    ['ArrowRight', 'Apr$49,800'],
    ['Home', 'Jan$41,200'],
  ] as const) {
    await userEvent.keyboard(`{${key}}`)
    await Reader.reads(text)
  }

  await userEvent.keyboard('{Enter}')
  await userEvent.keyboard('{Escape}')
  await Reader.isIdle()
  expect(events.at(-2)).toEqual(['click', 'Jan', 'keydown'])
  expect(events.at(-1)).toEqual(['hover', null])
})

test('a screen reader hears one value after a run of keys, and none from a pointer', async () => {
  await Reader.serve(revenue)
  const root = page.getByRole('application', { name: /^Revenue, bar chart with 1 series/ })
  await expect.element(root).toBeInTheDocument()
  const voice = Reader.find('[aria-live=polite]')
  const said: string[] = []
  const observer = new MutationObserver(() => {
    if (voice.textContent) said.push(voice.textContent)
  })
  observer.observe(voice, { childList: true })

  await userEvent.keyboard('{Tab}')
  await expect.poll(() => said).toEqual(['Jan, $41,200'])
  // The keys of one run come without a pause. Keys from outside the page have pauses of any length.
  for (let count = 0; count < 3; count++) Reader.press('ArrowRight')
  await expect.poll(() => said).toEqual(['Jan, $41,200', 'Apr, $49,800'])

  await Reader.point(0.12)
  await Reader.reads('Jan$41,200')
  await Reader.wait(400)
  expect(said).toHaveLength(2)
})

test('a tap shows a value until a tap outside the chart', async () => {
  const { events } = await Reader.serve(revenue)
  await commands.tap('.sanguine', 0.33, 0.6)
  await Reader.reads('Feb$38,900')
  await Reader.wait(300)
  await Reader.reads('Feb$38,900')
  expect(events.at(-1)).toEqual(['click', 'Feb', 'click'])

  await commands.tap('.sanguine', 0.01, 1.1)
  await Reader.isIdle()
})

test('the nearest dot answers a pointer and the arrow keys', async () => {
  await Reader.serve(people)
  await userEvent.keyboard('{Tab}')
  await Reader.reads('Redheight160weight52')
  await userEvent.keyboard('{ArrowRight}')
  await Reader.reads('Redheight172weight70')
  await userEvent.keyboard('{ArrowUp}')
  await Reader.reads('Blueheight181weight77')

  await Reader.point(0.99, 0.05)
  await Reader.reads('Blueheight190weight95')
  expect(document.querySelectorAll('.sg-ring>circle')).toHaveLength(1)
})

test('the active dot has a ring in the color of the text, in light and in dark', async () => {
  for (const [colorScheme, color] of [
    ['light', 'rgb(0, 0, 0)'],
    ['dark', 'rgb(255, 255, 255)'],
  ] as const) {
    await commands.setMedia({ colorScheme })
    if (colorScheme === 'light') await Reader.serve(people)
    await Reader.point(0.99, 0.05)
    await Reader.reads('Blueheight190weight95')
    const ring = getComputedStyle(Reader.find('.sg-ring>circle'))
    expect(ring.stroke).toBe(color)
    expect(ring.strokeWidth).toBe('1.5px')
  }
})

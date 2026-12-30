// What a reader does with a chart, and what the chart answers. Each behavior runs in each browser.

import * as assert from 'node:assert/strict'
import type { BrowserContextOptions, Page } from 'playwright'
import type { Chart, Instance } from '@wevm/sanguine'

/** The pages of the test server. The keys are paths. */
export type Site = {
  /** The paths that the page asked for since it opened. */
  readonly requests: string[]
  readonly url: string
  /** Draws a chart with the library in this process. */
  readonly render: (chart: Chart) => string
}

export type Behavior = {
  readonly context?: BrowserContextOptions
  readonly path: string
  readonly run: (page: Page, site: Site) => Promise<void>
  readonly title: string
}

declare global {
  var chart: Instance
  var charts: readonly Instance[]
  var events: unknown[]
  /** Makes the chart of the page with functions. */
  var make: (limit: number) => Chart
  var said: string[]
}

export const revenue: Chart = {
  axes: { y: { format: '$' } },
  data: [
    { month: 'Jan', revenue: 41200 },
    { month: 'Feb', revenue: 38900 },
    { month: 'Mar', revenue: 52300 },
    { month: 'Apr', revenue: 49800 },
  ],
  marks: [{ type: 'bar', x: 'month', y: 'revenue' }],
  title: 'Revenue',
}

export const visits: Chart = {
  data: [
    { day: 'Mon', direct: 12, search: 30 },
    { day: 'Tue', direct: 48, search: 22 },
    { day: 'Wed', direct: 16, search: 41 },
    { day: 'Thu', direct: 51, search: 18 },
  ],
  marks: [{ type: 'line', x: 'day', y: ['direct', 'search'] }],
}

export const people: Chart = {
  data: [
    { height: 160, team: 'Red', weight: 52 },
    { height: 172, team: 'Red', weight: 70 },
    { height: 181, team: 'Blue', weight: 77 },
    { height: 190, team: 'Blue', weight: 95 },
  ],
  marks: [{ fill: 'team', type: 'dot', x: 'height', y: 'weight' }],
}

const panel = (page: Page) => page.locator('.sg-panel')

/** Moves the pointer to a share of the width and the height of the chart. */
async function point(page: Page, x: number, y = 0.6): Promise<void> {
  const box = await page.locator('.sanguine').boundingBox()
  assert.ok(box)
  await page.mouse.move(box.x + box.width * x, box.y + box.height * y)
}

/** Waits until the panel shows a text. */
async function reads(page: Page, text: string): Promise<void> {
  await page.locator('.sanguine.sg-on').waitFor({ state: 'attached' })
  await page.waitForFunction(
    (text) => document.querySelector('.sg-panel')?.textContent === text,
    text,
  )
}

/** Waits until the panel stays in one place, and returns its left edge. */
async function rests(page: Page): Promise<number> {
  return page.evaluate(async () => {
    const element = document.querySelector('.sg-panel')
    let last = Number.NaN
    for (let same = 0; same < 5; ) {
      await new Promise(requestAnimationFrame)
      const left = element?.getBoundingClientRect().left ?? 0
      same = left === last ? same + 1 : 0
      last = left
    }
    return last
  })
}

/** Compares the picture of a chart on the page with one that the library drew in this process. */
async function matches(page: Page, chart: string, expected: string): Promise<void> {
  const svg = await page.locator(`${chart}>svg`).first().evaluate((svg) => svg.outerHTML)
  const parsed = await page.evaluate((text) => {
    const template = document.createElement('template')
    template.innerHTML = text
    return template.content.firstElementChild?.outerHTML
  }, expected)
  assert.equal(svg, parsed)
}

const core = (site: Site) => site.requests.filter((path) => /wasm|core|redraw/.test(path))

/** Records the left edge of the panel for each frame of a move to another value. */
async function record(page: Page, x: number, frames: number) {
  return page.evaluate(
    async (options) => {
      const root = document.querySelector('.sanguine')
      const element = document.querySelector('.sg-panel')
      if (!root || !element) throw new Error('The page has no chart.')
      const box = root.getBoundingClientRect()
      const clientX = box.left + box.width * options.x
      const clientY = box.top + box.height * 0.6
      const place = { clientX, clientY, pointerType: 'mouse' }
      root.dispatchEvent(new PointerEvent('pointermove', place))
      const text = element.textContent
      const lefts = [element.getBoundingClientRect().left]
      for (let i = 0; i < options.frames; i++) {
        await new Promise(requestAnimationFrame)
        lefts.push(element.getBoundingClientRect().left)
      }
      return { lefts, text }
    },
    { frames, x },
  )
}

/** Returns points at a small distance on a path of cubic curves. */
function sample(outline: string): readonly (readonly [number, number])[] {
  const numbers = outline.match(/[\d.]+/g)?.map(Number) ?? []
  const points: (readonly [number, number])[] = []
  for (let i = 0; i + 7 < numbers.length; i += 6)
    for (let step = 0; step <= 2000; step++) {
      const [a, b] = [step / 2000, 1 - step / 2000]
      const weights = [b * b * b, 3 * a * b * b, 3 * a * a * b, a * a * a]
      const at = (axis: number) =>
        weights.reduce((sum, weight, k) => sum + weight * (numbers[i + k * 2 + axis] ?? 0), 0)
      points.push([at(0), at(1)])
    }
  return points
}

export const behaviors: readonly Behavior[] = [
  {
    path: '/server',
    async run(page, site) {
      await point(page, 0.12)
      await reads(page, 'Jan$41,200')
      const first = await rests(page)
      await point(page, 0.8)
      await reads(page, 'Apr$49,800')
      assert.ok((await rests(page)) > first + 100)
      await page.mouse.move(1, 1)
      await page.locator('.sanguine:not(.sg-on)').waitFor()
      assert.deepEqual(core(site), [])
    },
    title: 'a chart from the server shows and moves its tooltip without the core',
  },
  {
    path: '/browser',
    async run(page, site) {
      await point(page, 0.12)
      await reads(page, 'Jan$41,200')
      const first = await rests(page)
      await point(page, 0.8)
      await reads(page, 'Apr$49,800')
      assert.ok((await rests(page)) > first + 100)
      assert.equal(core(site).filter((path) => path.endsWith('.wasm')).length, 1)
    },
    title: 'a chart from the browser loads the core once and shows the same tooltip',
  },
  {
    path: '/server',
    async run(page) {
      await point(page, 0.12)
      const start = await rests(page)
      const { lefts, text } = await record(page, 0.8, 40)
      assert.equal(text, 'Apr$49,800')
      assert.equal(lefts[0], start)
      const end = await rests(page)
      assert.ok(lefts.some((left) => left > start + 1 && left < end - 1))
      lefts.forEach((left, i) => {
        assert.ok(left >= (lefts[i - 1] ?? start) - 0.05)
        assert.ok(left <= end + 0.05)
      })
    },
    title: 'the value changes at once and the panel glides to its place without a bounce',
  },
  {
    path: '/server',
    async run(page) {
      await point(page, 0.12)
      await rests(page)
      const first = await record(page, 0.8, 4)
      const middle = first.lefts.at(-1) ?? 0
      const second = await record(page, 0.12, 2)
      assert.ok(Math.abs((second.lefts[0] ?? 0) - middle) < 0.05)
      assert.equal(second.text, 'Jan$41,200')
    },
    title: 'a new target in the middle of a glide continues from the current place',
  },
  {
    context: { reducedMotion: 'reduce' },
    path: '/server',
    async run(page) {
      await point(page, 0.12)
      await rests(page)
      const { lefts } = await record(page, 0.8, 3)
      assert.equal(lefts[0], await rests(page))
    },
    title: 'reduced motion moves the panel without a glide',
  },
  {
    path: '/lines',
    async run(page) {
      await point(page, 0.12)
      await reads(page, 'Mondirect12search30')
      await rests(page)
      const found = await page.evaluate(async () => {
        const root = document.querySelector('.sanguine')
        const box = root?.getBoundingClientRect() ?? new DOMRect()
        const place = { clientX: box.left + box.width * 0.85, clientY: box.top + box.height / 2 }
        root?.dispatchEvent(new PointerEvent('pointermove', { ...place, pointerType: 'mouse' }))
        const read = (selector: string, name: string) =>
          [...document.querySelectorAll(selector)].map((shape) => shape.getAttribute(name) ?? '')
        const frames: string[][] = []
        for (let frame = 0; frame < 12; frame++) {
          await new Promise(requestAnimationFrame)
          frames.push(read('.sg-points>path', 'transform'))
        }
        return { frames, lines: read('.sanguine>svg>path[fill="none"]', 'd') }
      })
      const lines = found.lines.map(sample)
      for (const frame of found.frames)
        frame.forEach((transform, i) => {
          const [x = 0, y = 0] = transform.match(/[\d.]+/g)?.map(Number) ?? []
          const distances = lines[i]?.map((at) => Math.hypot(at[0] - x, at[1] - y)) ?? []
          assert.ok(Math.min(...distances) < 0.2, `${transform} is not on line ${i}`)
        })
      const starts = new Set(found.frames.map((frame) => frame[0]))
      assert.ok(starts.size > 3, 'the points do not travel')
    },
    title: 'the points of two lines stay on their lines while they travel',
  },
  {
    path: '/server',
    async run(page) {
      await page.keyboard.press('Tab')
      await reads(page, 'Jan$41,200')
      await page.keyboard.press('ArrowRight')
      await reads(page, 'Feb$38,900')
      await page.keyboard.press('End')
      await reads(page, 'Apr$49,800')
      await page.keyboard.press('ArrowRight')
      await reads(page, 'Apr$49,800')
      await page.keyboard.press('Home')
      await reads(page, 'Jan$41,200')
      await page.keyboard.press('Enter')
      await page.keyboard.press('Escape')
      await page.locator('.sanguine:not(.sg-on)').waitFor()
      const events = await page.evaluate(() => globalThis.events)
      assert.deepEqual(events.at(-2), ['click', 'Jan', 'keydown'])
      assert.deepEqual(events.at(-1), ['hover', null])
    },
    title: 'the keyboard reaches every value, opens one, and leaves the chart',
  },
  {
    path: '/server',
    async run(page) {
      const root = page.getByRole('application', { name: /^Revenue, bar chart with 1 series/ })
      await root.waitFor()
      await page.evaluate(() => {
        globalThis.said = []
        const voice = document.querySelector('[aria-live=polite]')
        if (!voice) throw new Error('The chart has no live region.')
        new MutationObserver(() => {
          if (voice.textContent) globalThis.said.push(voice.textContent)
        }).observe(voice, { childList: true })
      })
      await page.keyboard.press('Tab')
      for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight']) await page.keyboard.press(key)
      await page.waitForFunction(() => globalThis.said.length > 0)
      await page.waitForTimeout(400)
      assert.deepEqual(await page.evaluate(() => globalThis.said), ['Apr, $49,800'])
      await point(page, 0.12)
      await page.waitForTimeout(400)
      assert.equal(await page.evaluate(() => globalThis.said.length), 1)
    },
    title: 'a screen reader hears one value after a run of keys, and none from a pointer',
  },
  {
    context: { hasTouch: true },
    path: '/server',
    async run(page) {
      const box = await page.locator('.sanguine').boundingBox()
      assert.ok(box)
      await page.touchscreen.tap(box.x + box.width * 0.33, box.y + box.height * 0.6)
      await reads(page, 'Feb$38,900')
      await page.waitForTimeout(300)
      await reads(page, 'Feb$38,900')
      const events = await page.evaluate(() => globalThis.events)
      assert.deepEqual(events.at(-1), ['click', 'Feb', 'click'])
      await page.touchscreen.tap(box.x + 5, box.y + box.height + 20)
      await page.locator('.sanguine:not(.sg-on)').waitFor()
    },
    title: 'a tap shows a value until a tap outside the chart',
  },
  {
    path: '/dots',
    async run(page) {
      await page.keyboard.press('Tab')
      await reads(page, 'Redheight160weight52')
      await page.keyboard.press('ArrowRight')
      await reads(page, 'Redheight172weight70')
      await page.keyboard.press('ArrowUp')
      await reads(page, 'Blueheight181weight77')
      await point(page, 0.99, 0.05)
      await reads(page, 'Blueheight190weight95')
      assert.equal(await page.locator('.sg-ring>circle').count(), 1)
    },
    title: 'the nearest dot answers a pointer and the arrow keys',
  },
  {
    path: '/server',
    async run(page, site) {
      const next = { ...revenue, data: [{ month: 'Dec', revenue: 90 }], title: 'December' }
      await point(page, 0.12)
      const width = await page.evaluate(async (next) => {
        await globalThis.chart.update(next)
        return document.querySelector('.sanguine')?.clientWidth ?? 0
      }, next)
      await matches(page, '.sanguine', site.render({ ...next, width }))
      await reads(page, 'Dec$90')
      assert.equal(core(site).filter((path) => path.endsWith('.wasm')).length, 1)
    },
    title: 'new data on a chart from the server loads the core and keeps the tooltip',
  },
  {
    path: '/wide',
    async run(page, site) {
      await page.setViewportSize({ height: 800, width: 620 })
      await page.waitForTimeout(200)
      assert.deepEqual(core(site), [])
      await page.setViewportSize({ height: 800, width: 390 })
      await page.waitForFunction(() => {
        const svg = document.querySelector('.sanguine>svg')
        return Number(svg?.getAttribute('width')) === svg?.clientWidth
      })
      await point(page, 0.12)
      await reads(page, 'Jan$41,200')
      assert.equal(core(site).filter((path) => path.endsWith('.wasm')).length, 1)
    },
    title: 'a small new width scales the picture, and a large one draws it again',
  },
  {
    path: '/themes',
    async run(page, site) {
      const read = (theme: string) =>
        page.evaluate((theme) => {
          const root = document.querySelector(`#${theme} .sanguine`)
          const [card, panel] = ['svg>rect', '.sg-panel'].map((selector) => {
            const element = root?.querySelector(selector)
            return element ? getComputedStyle(element) : undefined
          })
          return { card: card?.fill, font: panel?.fontFamily, panel: panel?.backgroundColor }
        }, theme)
      for (const theme of ['ink', 'soft']) {
        await page.locator(`#${theme}`).hover()
        await page.locator(`#${theme} .sanguine.sg-on`).waitFor()
      }
      for (const theme of ['ink', 'soft'] as const) {
        const root = page.locator(`#${theme} .sanguine`)
        const width = await root.evaluate((element) => element.clientWidth)
        const expected = site.render({ ...revenue, theme, width })
        await page.mouse.move(1, 1)
        await page.locator(`#${theme} .sanguine:not(.sg-on)`).waitFor()
        await matches(page, `#${theme} .sanguine`, expected)
      }
      const [ink, soft] = await Promise.all(['ink', 'soft'].map(read))
      assert.equal(ink?.card, 'rgb(251, 249, 244)')
      assert.equal(soft?.card, 'rgb(255, 255, 255)')
      assert.notEqual(ink?.panel, soft?.panel)
      assert.notEqual(ink?.font, soft?.font)

      // A page loads the themes of its charts, and no other one.
      const files = () => site.requests.filter((path) => path.includes('/dist/themes/')).sort()
      assert.deepEqual(files().map((path) => path.split('/').at(-1)), ['ink.js', 'soft.js'])
      await page.evaluate((chart) => globalThis.charts[0]?.update(chart), {
        ...revenue,
        theme: 'blueprint',
      } as const)
      assert.equal((await read('ink')).card, 'rgb(28, 79, 150)')
      assert.equal((await read('soft')).card, 'rgb(255, 255, 255)')
      assert.equal(files().length, 3)
    },
    title: 'two themes on one page keep their looks, and each loads its own file',
  },
  {
    path: '/browser',
    async run(_, site) {
      assert.deepEqual(site.requests.filter((path) => path.includes('/dist/themes/')), [])
    },
    title: 'a chart without a theme loads no theme file',
  },
  {
    path: '/react/server',
    async run(page, site) {
      await point(page, 0.12)
      await reads(page, 'Jan$41,200')
      assert.match(await page.locator('#marker').innerText(), /^Jan 41200(\.\d+)? \d+$/)
      await page.mouse.down()
      await page.mouse.up()
      await page.waitForFunction(() => document.querySelector('#clicked')?.textContent === 'Jan')
      assert.deepEqual(core(site), [])
      // The pointer waits at the place of the new bar before a slow core arrives.
      await page.route('**/*.wasm', async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 300))
        await route.continue()
      })
      await page.getByText('Add May').click()
      await point(page, 0.8)
      await reads(page, 'May$61,200')
      assert.equal(core(site).filter((path) => path.endsWith('.wasm')).length, 1)
    },
    title: 'a React chart from the server hydrates without the core and then takes new data',
  },
  {
    path: '/custom',
    async run(page) {
      const fills = () =>
        page.locator('.sanguine>svg').first().evaluate((svg) =>
          [...svg.querySelectorAll(':scope>g,:scope>path')].map(
            (shape) => getComputedStyle(shape).fill,
          ),
        )
      const blue = 'rgb(0, 0, 255)'
      assert.deepEqual(await fills(), [blue, 'rgb(255, 0, 0)', blue])
      await page.emulateMedia({ colorScheme: 'dark' })
      assert.deepEqual(await fills(), [blue, 'rgb(0, 255, 0)', blue])
      // The active mark is a copy, and it copies the shape of the application.
      await point(page, 0.5)
      await reads(page, 'Feb9')
      assert.equal(await page.locator('.sg-cursor .own').count(), 1)
      await page.evaluate(() => globalThis.chart.update(globalThis.make(5)))
      assert.equal(await page.locator('.sanguine>svg:not(.sg-cursor) .own').count(), 2)
    },
    title: 'functions replace the paint and the shape of bars, also for the active one',
  },
  {
    path: '/react/custom/server',
    async run(page, site) {
      const picture = page.locator('.sanguine>svg').first()
      const opacities = () =>
        picture.locator(':scope>path').evaluateAll((bars) =>
          bars.map((bar) => getComputedStyle(bar).opacity),
        )
      assert.equal(await picture.locator('.flag>path[stroke=currentColor]').count(), 4)
      assert.equal(await picture.locator('.flag').first().getAttribute('stroke-width'), '2')
      assert.equal(await picture.locator('title').last().textContent(), 'Goal & limit of Apr: 0')
      assert.deepEqual(await opacities(), ['1', '1', '1', '1'])
      await page.waitForTimeout(100)
      assert.deepEqual(core(site), [])

      await point(page, 0.12)
      await page.mouse.down()
      await page.mouse.up()
      await page.waitForFunction(() => document.querySelector('svg>[style*="opacity:0.25"]'))
      assert.deepEqual(await opacities(), ['1', '0.25', '0.25', '0.25'])
      const flag = picture.locator('.flag').first()
      await flag.dispatchEvent('click')
      assert.equal(await flag.locator('title').textContent(), 'Goal & limit of Jan: 1')
      await page.getByText('Remove').click()
      await page.waitForFunction(() => document.querySelectorAll('.flag').length === 3)
      assert.equal(core(site).filter((path) => path.endsWith('.wasm')).length, 1)
    },
    title: 'React elements of a server stay without the core, and then respond in the browser',
  },
  {
    path: '/react/custom/browser',
    async run(page) {
      const flags = page.locator('.sanguine>svg .flag')
      await flags.first().waitFor()
      assert.equal(await flags.count(), 4)
      const bar = page.locator('.sanguine>svg>path').nth(2)
      const fill = () => bar.evaluate((element) => getComputedStyle(element).fill)
      assert.equal(await fill(), 'rgb(48, 164, 108)')
      await page.emulateMedia({ colorScheme: 'dark' })
      assert.equal(await fill(), 'rgb(61, 214, 140)')
    },
    title: 'React elements replace shapes in a chart that the browser draws',
  },
  {
    path: '/react/browser',
    async run(page) {
      await page.locator('.sanguine>svg').first().waitFor()
      await point(page, 0.12)
      await reads(page, 'Jan$41,200')
      await page.getByText('Add May').click()
      await point(page, 0.8)
      await reads(page, 'May$61,200')
      await page.keyboard.press('Shift+Tab')
      assert.match(await panel(page).innerText(), /Jan|May/)
    },
    title: 'a React chart draws in the browser and takes new data',
  },
]

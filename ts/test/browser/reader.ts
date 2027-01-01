// Adds elements to a page, and does what a reader does. Tests in browser mode
// call these functions.

const open: (() => void)[] = []

/** Runs a function when the test ends. */
export const onClose = (run: () => void) => open.push(run)

/** Removes what the test put on the page. */
export function close(): void {
  for (const run of open.splice(0)) run()
}

/** Adds an empty element to the page. */
export function addElement(): HTMLElement {
  const element = document.createElement('main')
  document.body.append(element)
  return element
}

/** Returns the first element for a selector. */
export function find<element extends Element = Element>(
  selector: string,
): element {
  const found = document.querySelector<element>(selector)
  if (!found) throw new Error(`${selector} is not on the page.`)
  return found
}

export const wait = (milliseconds: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, milliseconds))

export const nextFrame = () => new Promise<number>(requestAnimationFrame)

/** Presses a key on the element with the focus, at an exact time. */
export function press(key: string): void {
  document.activeElement?.dispatchEvent(
    new KeyboardEvent('keydown', { bubbles: true, key }),
  )
}

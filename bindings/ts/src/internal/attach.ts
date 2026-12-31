/** @module Starts what makes a drawn chart respond to a reader. */
import * as Client from './client.js'
import type * as Custom from './custom.js'
import type * as Explore from './explore.js'
import type * as Page from './page.js'

/** Starts the client, or tells it about a new drawing. */
export function attach(page: Page.Page, root: HTMLElement, slots?: readonly Custom.Slot[]): void {
  const { client, options } = page
  if (client) client.refresh()
  else page.client = Client.attach(root, options)
  options.onDraw?.(slots)
  // The names in a legend need `more` from the core, because it knows where they are.
  if ((page.client!.data().more || options.on) && !page.explorer) {
    // A name for the module would make a bundler write a wrapper around it.
    const load: Promise<typeof Explore> = import('./explore.js')
    page.explorer = load.then((module) => module.start(page)).catch(reportError)
  }
}

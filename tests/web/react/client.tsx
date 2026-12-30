// The entry of the browser. An element with HTML from the server keeps it.

import { createRoot, hydrateRoot } from 'react-dom/client'
import { Custom } from './custom.js'
import { Revenue } from './revenue.js'

const element = document.querySelector<HTMLElement>('#root')
const page = element?.dataset['page'] === 'custom' ? <Custom /> : <Revenue />
if (element?.firstElementChild) hydrateRoot(element, page)
else if (element) createRoot(element).render(page)

// The entry of the browser for the charts in TypeScript. HTML from the server
// stays.

import { createRoot, hydrateRoot } from 'react-dom/client'
import { Goals } from './goals.js'
import { Revenue } from './revenue.js'

const element = document.querySelector<HTMLElement>('#root')!
const page = element.dataset['page'] === 'goals' ? <Goals /> : <Revenue />
if (element.firstElementChild) hydrateRoot(element, page)
else createRoot(element).render(page)

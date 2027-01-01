// The entry of the browser for the charts in TypeScript. HTML from the server
// stays.

import { createRoot, hydrateRoot } from 'react-dom/client'
import { Goals } from './goals.js'
import { Revenue } from './revenue.js'
import { Shares } from './shares.js'

const pages = { goals: <Goals />, revenue: <Revenue />, shares: <Shares /> }
const element = document.querySelector<HTMLElement>('#root')!
const { page: name = 'revenue' } = element.dataset
const page = pages[name as keyof typeof pages]
if (element.firstElementChild) hydrateRoot(element, page)
else createRoot(element).render(page)

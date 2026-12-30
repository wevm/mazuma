// The entry of the browser. An element with HTML from the server keeps it.

import { createRoot, hydrateRoot } from 'react-dom/client'
import { Goals } from './goals.js'
import { Parts } from './parts.js'
import { Revenue } from './revenue.js'

const element = document.querySelector<HTMLElement>('#root')
const pages = { goals: <Goals />, parts: <Parts />, revenue: <Revenue /> }
const page = pages[(element?.dataset['page'] ?? 'revenue') as keyof typeof pages]
if (element?.firstElementChild) hydrateRoot(element, page)
else if (element) createRoot(element).render(page)

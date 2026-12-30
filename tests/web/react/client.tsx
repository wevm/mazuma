// The entry of the browser. An element with HTML from the server keeps it.

import { createRoot, hydrateRoot } from 'react-dom/client'
import { Revenue } from './revenue.js'

const element = document.querySelector('#root')
if (element?.firstElementChild) hydrateRoot(element, <Revenue />)
else if (element) createRoot(element).render(<Revenue />)

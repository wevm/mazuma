// The entry of the server. The argument `custom` picks the other page.

import { renderToString } from 'react-dom/server'
import { Custom } from './custom.js'
import { Revenue } from './revenue.js'

const page = process.argv[2] === 'custom' ? <Custom /> : <Revenue />
process.stdout.write(renderToString(page))

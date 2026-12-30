// The entry of the server.

import { renderToString } from 'react-dom/server'
import { Revenue } from './revenue.js'

process.stdout.write(renderToString(<Revenue />))

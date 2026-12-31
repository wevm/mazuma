// Adds the matcher for pictures to the tests in Node.

import { expect } from 'vite-plus/test'
import * as Images from './images.js'

expect.extend({ toMatchImage: Images.toMatchImage })

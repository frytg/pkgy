import { Hono } from '@hono/hono'

import instancePath from './instance.ts'
import peersPath from './peers.ts'

export const router = new Hono()

router.get('/instance', instancePath)
router.get('/peers', peersPath)

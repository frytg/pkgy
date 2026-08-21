import { Hono } from '@hono/hono'

import authorizePath from './authorize.ts'
import callbackPath from './callback.ts'
import disconnectPath from './disconnect.ts'

export const router = new Hono()

router.get('/authorize', authorizePath)
router.get('/callback', callbackPath)
router.get('/disconnect', disconnectPath)

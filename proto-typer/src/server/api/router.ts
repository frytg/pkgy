import { Hono } from '@hono/hono'

import connectionsPath from './connections.ts'
import { router as mastodonRouter } from './mastodon/router.ts'
import { router as xRouter } from './x/router.ts'

export const router = new Hono()

router.get('/connections', connectionsPath)
router.route('/mastodon', mastodonRouter)
router.route('/x', xRouter)

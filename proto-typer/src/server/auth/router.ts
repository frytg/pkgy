import { Hono } from '@hono/hono'

import { router as mastodonRouter } from './mastodon/router.ts'
import { router as xRouter } from './x/router.ts'

export const router: Hono = new Hono()

router.route('/mastodon', mastodonRouter)
router.route('/x', xRouter)

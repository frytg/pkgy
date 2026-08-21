import { Hono } from '@hono/hono'

import configPath from './config.ts'
import { router as mastodonRouter } from './mastodon/router.ts'

export const router = new Hono()

router.get('/config', configPath)
router.route('/mastodon', mastodonRouter)

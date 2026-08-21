import type { Context } from '@hono/hono'

import { COOKIE_MASTODON } from '../../../constants.ts'
import { clearPlatformCookie } from '../../lib/platform-cookies.ts'

export default (c: Context): Response => {
	clearPlatformCookie(c, COOKIE_MASTODON)
	return c.redirect('/social/compose')
}

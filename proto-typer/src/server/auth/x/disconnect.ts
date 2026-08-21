import type { Context } from '@hono/hono'

import { COOKIE_X } from '../../../constants.ts'
import { clearPlatformCookie } from '../../lib/platform-cookies.ts'

export default (c: Context): Response => {
	clearPlatformCookie(c, COOKIE_X)
	return c.redirect('/social/compose')
}

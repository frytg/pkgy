import type { Context } from '@hono/hono'

import { COOKIE_MASTODON, COOKIE_X } from '../../constants.ts'
import { getPlatformCookie, type MastodonCookie, type XCookie } from '../lib/platform-cookies.ts'

export default (c: Context) => {
	const mastodon = getPlatformCookie<MastodonCookie>(c, COOKIE_MASTODON)
	const x = getPlatformCookie<XCookie>(c, COOKIE_X)

	return c.json({
		mastodon: mastodon
			? { connected: true, acct: mastodon.acct, instance: mastodon.instance, username: mastodon.username }
			: { connected: false },
		x: x ? { connected: true, username: x.username } : { connected: false },
	})
}

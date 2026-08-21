import logger from '@frytg/logger'
import type { Context } from '@hono/hono'
import undici from 'undici'

import { getMastodonCredentials } from '../../lib/mastodon-auth.ts'

const source = 'api/mastodon/notifications'

export default async (c: Context) => {
	try {
		const credResult = getMastodonCredentials(c)
		if ('error' in credResult) {
			return c.json({ error: credResult.error }, credResult.status)
		}

		const { instance, accessToken } = credResult.credentials
		const limit = c.req.query('limit') || '40'
		const notificationsRes = await undici.fetch(
			`https://${instance}/api/v1/notifications?${new URLSearchParams({ limit }).toString()}`,
			{ headers: { Authorization: `Bearer ${accessToken}` } }
		)

		if (!notificationsRes.ok) {
			logger.error({
				message: 'mastodon notifications failed',
				source,
				data: { status: notificationsRes.status, body: await notificationsRes.text() },
			})
			return c.json({ error: 'Failed to fetch Mastodon notifications' }, 502)
		}

		return c.json(await notificationsRes.json())
	} catch (error) {
		logger.error({ message: 'mastodon notifications failed', source, error })
		return c.json({ error: 'Error' }, 500)
	}
}

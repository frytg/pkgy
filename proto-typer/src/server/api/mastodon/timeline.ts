import logger from '@frytg/logger'
import type { Context } from '@hono/hono'
import undici from 'undici'

import { getMastodonCredentials } from '../../lib/mastodon-auth.ts'

const source = 'api/mastodon/timeline'

export default async (c: Context) => {
	try {
		const credResult = getMastodonCredentials(c)
		if ('error' in credResult) {
			return c.json({ error: credResult.error }, credResult.status)
		}

		const { instance, accessToken } = credResult.credentials
		const params = new URLSearchParams({ limit: c.req.query('limit') || '40' })
		const excludeReblogs = c.req.query('exclude_reblogs')
		if (excludeReblogs) params.set('exclude_reblogs', excludeReblogs)

		const timelineRes = await undici.fetch(`https://${instance}/api/v1/timelines/home?${params.toString()}`, {
			headers: { Authorization: `Bearer ${accessToken}` },
		})

		if (!timelineRes.ok) {
			logger.error({
				message: 'mastodon timeline failed',
				source,
				data: { status: timelineRes.status, body: await timelineRes.text() },
			})
			return c.json({ error: 'Failed to fetch Mastodon timeline' }, 502)
		}

		return c.json(await timelineRes.json())
	} catch (error) {
		logger.error({ message: 'mastodon timeline failed', source, error })
		return c.json({ error: 'Error' }, 500)
	}
}

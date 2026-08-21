import logger from '@frytg/logger'
import type { Context } from '@hono/hono'
import undici from 'undici'

import { isValidMastodonInstanceHost, normalizeMastodonInstance } from '../../lib/mastodon-instance.ts'

const source = 'ext-api/mastodon/instance'

export default async (c: Context): Promise<Response> => {
	const host = normalizeMastodonInstance(c.req.query('host'))
	if (!host || !isValidMastodonInstanceHost(host)) {
		return c.json({ error: 'Invalid hostname' }, 400)
	}

	try {
		const response = await undici.fetch(`https://${host}/api/v1/instance`, {
			headers: { Accept: 'application/json' },
		})

		if (!response.ok) {
			return c.json({ error: 'Not a Mastodon instance' }, 404)
		}

		const data = (await response.json()) as Record<string, unknown>
		if (typeof data.uri !== 'string') {
			return c.json({ error: 'Not a Mastodon instance' }, 404)
		}

		return c.json({
			host,
			title: typeof data.title === 'string' ? data.title : host,
			uri: data.uri,
		})
	} catch (error) {
		logger.error({ message: 'mastodon instance lookup failed', source, error, data: { host } })
		return c.json({ error: 'Could not reach instance' }, 502)
	}
}

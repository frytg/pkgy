import logger from '@frytg/logger'
import type { Context } from '@hono/hono'
import undici from 'undici'

import { PEERS_SEARCH_HOST } from '../../../constants.ts'
const source = 'ext-api/mastodon/peers'

export default async (c: Context): Promise<Response> => {
	const query = c.req.query('q')?.trim() ?? ''
	if (query.length < 2) {
		return c.json([])
	}

	try {
		const searchUrl = new URL(`https://${PEERS_SEARCH_HOST}/api/v1/peers/search`)
		searchUrl.searchParams.set('q', query)

		const response = await undici.fetch(searchUrl, {
			headers: { Accept: 'application/json' },
		})

		if (!response.ok) {
			logger.error({
				message: 'mastodon peers search failed',
				source,
				data: { status: response.status, query },
			})
			return c.json({ error: 'Peer search unavailable' }, 502)
		}

		const peers = (await response.json()) as unknown
		if (!Array.isArray(peers)) {
			return c.json([])
		}

		const domains = peers.map((peer) => (typeof peer === 'string' ? peer.trim() : '')).filter((peer) => peer.length > 0)

		return c.json(domains)
	} catch (error) {
		logger.error({ message: 'mastodon peers search failed', source, error, data: { query } })
		return c.json({ error: 'Peer search unavailable' }, 502)
	}
}

import logger from '@frytg/logger'
import type { Context } from '@hono/hono'

import { mapXTweet, mediaByKeyFromIncludes, usersByIdFromIncludes, type XTweet } from './map-tweet.ts'
import { getXAccessToken, xApiFetch } from './session.ts'

const source = 'api/x/notifications'
const X_API = 'https://api.x.com/2'

// X has no notifications timeline in API v2; mentions are the closest equivalent.
// Scopes: tweet.read users.read
// API docs: https://docs.x.com/x-api/posts/timelines/get-mentions

export default async (c: Context) => {
	try {
		const tokenResult = await getXAccessToken(c)
		if ('error' in tokenResult) {
			return c.json({ error: tokenResult.error }, tokenResult.status)
		}

		const meRes = await xApiFetch(c, `${X_API}/users/me?user.fields=profile_image_url,name,username`)

		if (!meRes.ok) {
			const body = await meRes.text()
			logger.error({
				message: 'x users/me failed',
				source,
				data: { status: meRes.status, body },
			})
			if (meRes.status === 401) {
				return c.json({ error: 'X session expired — please reconnect' }, 401)
			}
			return c.json({ error: 'Failed to load X profile' }, 502)
		}

		const meBody = await meRes.json()
		const profile = meBody.data
		if (!profile?.id) {
			return c.json({ error: 'Failed to load X profile' }, 502)
		}

		const params = new URLSearchParams({
			max_results: c.req.query('limit') || '40',
			'tweet.fields': 'created_at,public_metrics,entities,attachments,referenced_tweets,in_reply_to_user_id,author_id',
			expansions: 'author_id,attachments.media_keys',
			'user.fields': 'profile_image_url,name,username',
			'media.fields': 'preview_image_url,url,type,alt_text',
		})

		const mentionsRes = await xApiFetch(c, `${X_API}/users/${profile.id}/mentions?${params}`)

		if (!mentionsRes.ok) {
			const body = await mentionsRes.text()
			logger.error({
				message: 'x user mentions failed',
				source,
				data: { status: mentionsRes.status, body },
			})
			if (mentionsRes.status === 401) {
				return c.json({ error: 'X session expired — please reconnect' }, 401)
			}
			return c.json({ error: 'Failed to fetch X mentions' }, 502)
		}

		const mentionsBody = await mentionsRes.json()
		const mediaByKey = mediaByKeyFromIncludes(mentionsBody.includes)
		const usersById = usersByIdFromIncludes(mentionsBody.includes)

		const posts = (mentionsBody.data || [])
			.map((tweet: XTweet) => {
				const author = tweet.author_id ? usersById.get(tweet.author_id) : null
				if (!author) return null
				return mapXTweet(tweet, author, mediaByKey, 'Mention')
			})
			.filter((post): post is NonNullable<typeof post> => Boolean(post))

		return c.json({ posts })
	} catch (error) {
		logger.error({ message: 'x notifications failed', source, error })
		return c.json({ error: 'Error' }, 500)
	}
}

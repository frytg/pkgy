import logger from '@frytg/logger'
import type { Context } from '@hono/hono'

import { mapXTweet, mediaByKeyFromIncludes, type XTweet } from './map-tweet.ts'
import { getXAccessToken, xApiFetch } from './session.ts'

const source = 'api/x/timeline'
const X_API = 'https://api.x.com/2'

// Credentials via OAuth 2.0 session (see /auth/x/authorize):
// Scopes: tweet.read users.read offline.access
// API docs: https://docs.x.com/x-api/posts/timelines/get-posts

export default async (c: Context) => {
	try {
		const tokenResult = await getXAccessToken(c)
		if ('error' in tokenResult) {
			return c.json({ error: tokenResult.error }, tokenResult.status)
		}

		const excludeReplies = c.req.query('exclude_replies') !== 'false'
		const excludeRetweets = c.req.query('exclude_retweets') !== 'false'
		const exclude: string[] = []
		if (excludeReplies) exclude.push('replies')
		if (excludeRetweets) exclude.push('retweets')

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
			'tweet.fields': 'created_at,public_metrics,entities,attachments,referenced_tweets,in_reply_to_user_id',
			expansions: 'attachments.media_keys',
			'media.fields': 'preview_image_url,url,type,alt_text',
		})
		if (exclude.length > 0) {
			params.set('exclude', exclude.join(','))
		}

		const tweetsRes = await xApiFetch(c, `${X_API}/users/${profile.id}/tweets?${params}`)

		if (!tweetsRes.ok) {
			const body = await tweetsRes.text()
			logger.error({
				message: 'x user tweets failed',
				source,
				data: { status: tweetsRes.status, body },
			})
			if (tweetsRes.status === 401) {
				return c.json({ error: 'X session expired — please reconnect' }, 401)
			}
			return c.json({ error: 'Failed to fetch X timeline' }, 502)
		}

		const tweetsBody = await tweetsRes.json()
		const mediaByKey = mediaByKeyFromIncludes(tweetsBody.includes)

		const posts = (tweetsBody.data || []).map((tweet: XTweet) => mapXTweet(tweet, profile, mediaByKey))

		return c.json({
			profile: {
				username: profile.username,
				name: profile.name,
				profileImageUrl: profile.profile_image_url,
			},
			posts,
		})
	} catch (error) {
		logger.error({ message: 'x timeline failed', source, error })
		return c.json({ error: 'Error' }, 500)
	}
}

import logger from '@frytg/logger'
import type { Context } from '@hono/hono'

import { type PostImage, parsePostImages } from '../shared/post-images.ts'
import { getXAccessToken, xApiFetch } from './session.ts'
import { uploadXMedia } from './upload-media.ts'

const source = 'api/x/create-post'
const X_API = 'https://api.x.com/2/tweets'
const X_MAX_CHARS = 280

// Credentials via OAuth 2.0 session (preferred) or env fallback:
// - X_OAUTH_CLIENT_ID: OAuth 2.0 Client ID (API Key) — required for /auth/x/authorize
// - X_OAUTH_CLIENT_SECRET: OAuth 2.0 Client Secret (API Key Secret) — required for /auth/x/authorize
// Enable OAuth 2.0 in developer.x.com; callback: {URL_SCHEME}://{host}/auth/x/callback
// API docs: https://docs.x.com/x-api/posts/manage-tweets/integrate

type PostBody = {
	text: string
	images?: PostImage[]
}

export default async (c: Context) => {
	try {
		const body: PostBody = await c.req.json()
		const text = body.text?.trim() ?? ''
		const parsedImages = parsePostImages(body.images)
		if (!parsedImages.ok) {
			return c.json({ error: parsedImages.error }, 400)
		}

		if (!text && parsedImages.images.length === 0) {
			return c.json({ error: 'Text or images are required' }, 400)
		}

		if (text.length > X_MAX_CHARS) {
			return c.json({ error: `Text exceeds X ${X_MAX_CHARS} character limit` }, 400)
		}

		const tokenResult = await getXAccessToken(c)
		if ('error' in tokenResult) {
			return c.json({ error: tokenResult.error }, tokenResult.status)
		}
		const accessToken = tokenResult.accessToken

		const mediaIds: string[] = []
		for (const image of parsedImages.images) {
			const mediaId = await uploadXMedia(accessToken, image.buffer, image.mimeType)
			if (!mediaId) {
				logger.error({
					message: 'x media upload failed',
					source,
					data: { mimeType: image.mimeType, bytes: image.buffer.byteLength },
				})
				return c.json({ error: 'Failed to upload image to X — please reconnect if needed' }, 502)
			}
			mediaIds.push(mediaId)
		}

		const tweetPayload: { text: string; media?: { media_ids: string[] } } = { text }
		if (mediaIds.length > 0) {
			tweetPayload.media = { media_ids: mediaIds }
		}

		const tweetRes = await xApiFetch(c, X_API, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(tweetPayload),
		})

		const tweetBody = await tweetRes.json()
		logger.log({
			level: tweetRes.ok ? 'info' : 'error',
			message: tweetRes.ok ? 'x tweet created' : 'x tweet failed',
			source,
			data: { status: tweetRes.status, tweetBody, tweetPayload },
		})

		if (!tweetRes.ok) {
			const errorMessage =
				tweetBody?.error ||
				(tweetRes.status === 401 ? 'X session expired — please reconnect' : 'Failed to create X post')
			return c.json({ error: errorMessage }, tweetRes.status === 401 ? 401 : 502)
		}

		return c.json({ success: true, tweet: tweetBody })
	} catch (error) {
		logger.error({ message: 'x post failed', source, error })
		return c.json({ error: 'Error' }, 500)
	}
}

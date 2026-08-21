import logger from '@frytg/logger'
import type { Context } from '@hono/hono'
import undici from 'undici'

import { getMastodonCredentials } from '../../lib/mastodon-auth.ts'
import { type PostImage, parsePostImages, postImageFilename } from '../shared/post-images.ts'

const source = 'api/mastodon/create-post'
const MASTODON_MAX_CHARS = 500

// API docs: https://docs.joinmastodon.org/methods/statuses/#create

type PostBody = {
	text: string
	images?: PostImage[]
}

type MastodonMediaResponse = {
	id: string
}

const uploadMastodonMedia = async (
	instance: string,
	accessToken: string,
	buffer: Buffer,
	mimeType: string,
	alt: string
): Promise<string | null> => {
	// undici.fetch requires undici.FormData — global FormData uploads an empty body.
	const formData = new undici.FormData()
	formData.append('file', new Blob([buffer], { type: mimeType }), postImageFilename(mimeType))
	if (alt) {
		formData.append('description', alt)
	}

	const mediaRes = await undici.fetch(`https://${instance}/api/v1/media`, {
		method: 'POST',
		headers: {
			Authorization: `Bearer ${accessToken}`,
		},
		body: formData,
	})

	if (!mediaRes.ok) {
		const body = await mediaRes.text()
		logger.error({
			message: `mastodon media upload failed > ${mediaRes.status}`,
			source,
			data: { status: mediaRes.status, body },
		})
		return null
	}

	const mediaBody = (await mediaRes.json()) as MastodonMediaResponse
	return mediaBody.id || null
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

		if (text.length > MASTODON_MAX_CHARS) {
			return c.json({ error: `Text exceeds Mastodon ${MASTODON_MAX_CHARS} character limit` }, 400)
		}

		const credResult = getMastodonCredentials(c)
		if ('error' in credResult) {
			return c.json({ error: credResult.error }, credResult.status)
		}

		const { instance, accessToken } = credResult.credentials

		const mediaIds: string[] = []
		for (const image of parsedImages.images) {
			const mediaId = await uploadMastodonMedia(instance, accessToken, image.buffer, image.mimeType, image.alt)
			if (!mediaId) {
				logger.error({
					message: 'mastodon media upload failed',
					source,
					data: { mimeType: image.mimeType, bytes: image.buffer.byteLength },
				})
				return c.json({ error: 'Failed to upload image to Mastodon' }, 502)
			}
			mediaIds.push(mediaId)
		}

		const statusPayload: { status: string; media_ids?: string[] } = { status: text }
		if (mediaIds.length > 0) {
			statusPayload.media_ids = mediaIds
		}

		const statusRes = await undici.fetch(`https://${instance}/api/v1/statuses`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${accessToken}`,
			},
			body: JSON.stringify(statusPayload),
		})

		const statusBody = await statusRes.json()
		logger.log({
			level: statusRes.ok ? 'info' : 'error',
			message: `mastodon status created > ${statusRes.status}`,
			source,
			data: { status: statusRes.status, statusBody },
		})

		if (!statusRes.ok) {
			return c.json({ error: 'Failed to create Mastodon post' }, 502)
		}

		return c.json({ success: true, status: statusBody })
	} catch (error) {
		logger.error({ message: 'mastodon post failed', source, error })
		return c.json({ error: 'Error' }, 500)
	}
}

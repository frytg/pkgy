import { Agent } from '@atproto/api'
import { isExpectedSessionError } from '@atproto/oauth-client'

import { detectFacets } from './bluesky-facets.ts'
import { getBlueskyOAuthClient } from './bluesky-oauth.ts'

const POST_IMAGE_MAX_COUNT = 4
const POST_IMAGE_MAX_BYTES = 5 * 1024 * 1024
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])

export type BlueskyProfile = {
	did: string
	handle?: string
}

export type BlueskyPostImage = {
	data: string
	mimeType: string
	alt?: string
}

export class BlueskyApiError extends Error {
	constructor(
		message: string,
		readonly status: 'not_connected' | 'expired' | 'invalid' | 'failed' = 'failed'
	) {
		super(message)
		this.name = 'BlueskyApiError'
	}
}

const graphemeCount = (text: string): number => {
	const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' })
	return [...segmenter.segment(text)].length
}

const base64ToBytes = (data: string): Uint8Array => {
	return Uint8Array.from(atob(data), (char) => char.charCodeAt(0))
}

const parsePostImages = (
	images: BlueskyPostImage[] | undefined
): { ok: true; images: Array<{ bytes: Uint8Array; mimeType: string; alt: string }> } | { ok: false; error: string } => {
	if (!images?.length) {
		return { ok: true, images: [] }
	}

	if (images.length > POST_IMAGE_MAX_COUNT) {
		return { ok: false, error: `At most ${POST_IMAGE_MAX_COUNT} images allowed` }
	}

	const parsed: Array<{ bytes: Uint8Array; mimeType: string; alt: string }> = []

	for (const image of images) {
		const mimeType = image.mimeType?.trim().toLowerCase()
		if (!mimeType || !ALLOWED_MIME_TYPES.has(mimeType)) {
			return { ok: false, error: 'Unsupported image type' }
		}

		const data = image.data?.trim()
		if (!data) {
			return { ok: false, error: 'Image data is required' }
		}

		let bytes: Uint8Array
		try {
			bytes = base64ToBytes(data)
		} catch {
			return { ok: false, error: 'Invalid image data' }
		}

		if (bytes.byteLength === 0) {
			return { ok: false, error: 'Image data is empty' }
		}

		if (bytes.byteLength > POST_IMAGE_MAX_BYTES) {
			return { ok: false, error: `Each image must be ${POST_IMAGE_MAX_BYTES / (1024 * 1024)} MB or smaller` }
		}

		parsed.push({
			bytes,
			mimeType,
			alt: image.alt?.trim() || '',
		})
	}

	return { ok: true, images: parsed }
}

/** Restore an authenticated Bluesky agent from the browser OAuth session. */
export const getBlueskyAgent = async (): Promise<Agent | null> => {
	const client = await getBlueskyOAuthClient()
	const restored = await client.initRestore()
	if (!restored?.session) return null
	return new Agent(restored.session)
}

/** Whether Bluesky is connected and the signed-in handle/DID, if available. */
export const getBlueskyConnection = async (): Promise<{ connected: boolean; handle?: string; did?: string }> => {
	try {
		const profile = await verifyBlueskySession()
		if (!profile) return { connected: false }
		return { connected: true, handle: profile.handle, did: profile.did }
	} catch {
		return { connected: false }
	}
}

/** Verify the stored Bluesky OAuth session and return profile info. */
export const verifyBlueskySession = async (): Promise<BlueskyProfile | null> => {
	try {
		const client = await getBlueskyOAuthClient()
		const restored = await client.initRestore()
		if (!restored?.session) return null

		const agent = new Agent(restored.session)
		const profile = await agent.getProfile({ actor: restored.session.did })
		return { did: restored.session.did, handle: profile.data.handle }
	} catch (error) {
		if (isExpectedSessionError(error)) return null
		throw error
	}
}

/** Revoke the current Bluesky OAuth session. */
export const disconnectBluesky = async (): Promise<void> => {
	const client = await getBlueskyOAuthClient()
	const restored = await client.initRestore(false)
	if (!restored?.session) return
	await client.revoke(restored.session.did)
}

/** Fetch the signed-in user's Bluesky home timeline. */
export const fetchBlueskyTimeline = async (limit = 40) => {
	const agent = await getBlueskyAgent()
	if (!agent) {
		throw new BlueskyApiError('Bluesky not connected — connect your account at /accounts', 'not_connected')
	}

	try {
		const timeline = await agent.app.bsky.feed.getTimeline({ limit })
		return timeline.data
	} catch (error) {
		if (isExpectedSessionError(error)) {
			throw new BlueskyApiError('Bluesky session expired — reconnect your profile', 'expired')
		}
		throw new BlueskyApiError('Failed to fetch Bluesky timeline', 'failed')
	}
}

/** Fetch Bluesky notifications with subject posts resolved by URI. */
export const fetchBlueskyNotifications = async (limit = 40) => {
	const agent = await getBlueskyAgent()
	if (!agent) {
		throw new BlueskyApiError('Bluesky not connected — connect your account at /accounts', 'not_connected')
	}

	try {
		const notificationsBody = await agent.app.bsky.notification.listNotifications({ limit })

		const subjectUris = [
			...new Set(
				(notificationsBody.data.notifications || [])
					.map((notification) => notification.reasonSubject)
					.filter(Boolean) as string[]
			),
		]

		let postsByUri: Record<string, unknown> = {}
		if (subjectUris.length > 0) {
			try {
				const postsBody = await agent.app.bsky.feed.getPosts({ uris: subjectUris })
				postsByUri = Object.fromEntries((postsBody.data.posts || []).map((post) => [post.uri, post]))
			} catch {}
		}

		return {
			...notificationsBody.data,
			postsByUri,
		}
	} catch (error) {
		if (isExpectedSessionError(error)) {
			throw new BlueskyApiError('Bluesky session expired — reconnect your profile', 'expired')
		}
		throw new BlueskyApiError('Failed to fetch Bluesky notifications', 'failed')
	}
}

/** Create a Bluesky post with optional images and auto-detected facets. */
export const createBlueskyPost = async (body: { text: string; images?: BlueskyPostImage[] }) => {
	const text = body.text?.trim() ?? ''
	const parsedImages = parsePostImages(body.images)
	if (!parsedImages.ok) {
		throw new BlueskyApiError(parsedImages.error, 'invalid')
	}

	if (!text && parsedImages.images.length === 0) {
		throw new BlueskyApiError('Text or images are required', 'invalid')
	}

	if (graphemeCount(text) > 300) {
		throw new BlueskyApiError('Text exceeds Bluesky 300 grapheme limit', 'invalid')
	}

	const agent = await getBlueskyAgent()
	if (!agent?.did) {
		throw new BlueskyApiError('Bluesky not connected — connect your account at /accounts', 'not_connected')
	}

	try {
		const facets = text ? detectFacets(text) : undefined

		const imageEmbeds = []
		for (const image of parsedImages.images) {
			const uploadBody = await agent.uploadBlob(image.bytes, {
				encoding: image.mimeType,
			})

			if (!uploadBody.data.blob) {
				throw new BlueskyApiError('Failed to upload image to Bluesky', 'failed')
			}

			imageEmbeds.push({
				alt: image.alt,
				image: uploadBody.data.blob,
			})
		}

		const postedBodyResponse = await agent.com.atproto.repo.createRecord({
			repo: agent.did,
			collection: 'app.bsky.feed.post',
			record: {
				$type: 'app.bsky.feed.post',
				text,
				createdAt: new Date().toISOString(),
				langs: ['en-US'],
				...(facets ? { facets } : {}),
				...(imageEmbeds.length > 0
					? {
							embed: {
								$type: 'app.bsky.embed.images',
								images: imageEmbeds,
							},
						}
					: {}),
			},
		})

		return { success: true, record: postedBodyResponse.data }
	} catch (error) {
		if (error instanceof BlueskyApiError) throw error
		if (isExpectedSessionError(error)) {
			throw new BlueskyApiError('Bluesky session expired — reconnect your profile', 'expired')
		}
		throw new BlueskyApiError('Failed to post to Bluesky', 'failed')
	}
}

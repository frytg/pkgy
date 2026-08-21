import { renderBlueskyFacets } from './bluesky-rich-text.ts'

type BlueskyPost = {
	uri: string
	author: {
		did: string
		handle: string
		avatar?: string
		displayName?: string
	}
	record: {
		text: string
		facets?: unknown
		createdAt: string
	}
	embed?: {
		$type: string
		images?: Array<{
			fullsize: string
			thumb: string
			alt?: string
		}>
		external?: {
			uri: string
			title?: string
			description?: string
			thumb?: string
		}
		video?: {
			playlist: string
			thumbnail?: string
			alt?: string
		}
	}
	replyCount?: number
	repostCount?: number
	likeCount?: number
}

/** Build a bsky.app URL for a Bluesky post record. */
export const getBlueskyPostUrl = (post: BlueskyPost): string => {
	const id = post.uri.replace('at://', '').replace(post.author.did, '').replace('/app.bsky.feed.post/', '')
	return `https://bsky.app/profile/${post.author.handle}/post/${id}`
}

/** Map Bluesky embed views to feed media attachments and link preview cards. */
export const mapBlueskyPostEmbed = (post: BlueskyPost, postUrl: string) => {
	const embed = post.embed
	if (!embed) {
		return { mediaAttachments: [], previewCard: null }
	}

	if (embed.$type === 'app.bsky.embed.images#view') {
		return {
			mediaAttachments: (embed.images || []).map((image) => ({
				type: 'image',
				url: image.fullsize,
				previewUrl: image.thumb,
				description: image.alt,
				pageUrl: postUrl,
			})),
			previewCard: null,
		}
	}

	if (embed.$type === 'app.bsky.embed.external#view') {
		const external = embed.external
		return {
			mediaAttachments: [],
			previewCard: external
				? {
						url: external.uri,
						title: external.title,
						description: external.description,
						image: external.thumb,
						providerName: null,
					}
				: null,
		}
	}

	if (embed.$type === 'app.bsky.embed.video#view') {
		const video = embed.video
		return {
			mediaAttachments: video
				? [
						{
							type: 'video',
							url: video.playlist,
							previewUrl: video.thumbnail,
							description: video.alt,
							pageUrl: postUrl,
						},
					]
				: [],
			previewCard: null,
		}
	}

	return { mediaAttachments: [], previewCard: null }
}

/** Map a Bluesky timeline feed item to the shared social feed post shape. */
export const mapBlueskyFeedItem = (item: { post: BlueskyPost; reply?: unknown }) => {
	const postUrl = getBlueskyPostUrl(item.post)
	const { mediaAttachments, previewCard } = mapBlueskyPostEmbed(item.post, postUrl)

	return {
		key: item.post.uri,
		label: item.reply ? 'Reply' : null,
		authorUrl: `https://bsky.app/profile/${item.post.author.handle}`,
		avatar: item.post.author.avatar,
		displayName: item.post.author.displayName || item.post.author.handle,
		handle: `@${item.post.author.handle}`,
		createdAt: item.post.record.createdAt,
		content: renderBlueskyFacets(item.post.record.text, item.post.record.facets),
		html: true,
		postUrl,
		replies: item.post.replyCount ?? null,
		reposts: item.post.repostCount ?? null,
		likes: item.post.likeCount ?? null,
		mediaAttachments,
		previewCard,
	}
}

const REASON_LABELS: Record<string, string> = {
	like: 'Like',
	repost: 'Repost',
	follow: 'Follow',
	mention: 'Mention',
	reply: 'Reply',
	quote: 'Quote',
}

/** Map a Bluesky notification to the shared social feed post shape. */
export const mapBlueskyNotification = (
	notification: {
		uri: string
		reason: string
		indexedAt: string
		reasonSubject?: string
		author: BlueskyPost['author']
	},
	postsByUri: Record<string, BlueskyPost>
) => {
	const label = REASON_LABELS[notification.reason] || notification.reason
	const subject = notification.reasonSubject ? postsByUri[notification.reasonSubject] : null

	if (subject) {
		const postUrl = getBlueskyPostUrl(subject)
		const { mediaAttachments, previewCard } = mapBlueskyPostEmbed(subject, postUrl)

		return {
			key: notification.uri,
			label,
			authorUrl: `https://bsky.app/profile/${notification.author.handle}`,
			avatar: notification.author.avatar,
			displayName: notification.author.displayName || notification.author.handle,
			handle: `@${notification.author.handle}`,
			createdAt: notification.indexedAt,
			content: renderBlueskyFacets(subject.record.text, subject.record.facets),
			html: true,
			postUrl,
			replies: null,
			reposts: null,
			likes: null,
			mediaAttachments,
			previewCard,
		}
	}

	return {
		key: notification.uri,
		label,
		authorUrl: `https://bsky.app/profile/${notification.author.handle}`,
		avatar: notification.author.avatar,
		displayName: notification.author.displayName || notification.author.handle,
		handle: `@${notification.author.handle}`,
		createdAt: notification.indexedAt,
		content: notification.reason === 'follow' ? 'Followed you' : label,
		html: false,
		postUrl: `https://bsky.app/profile/${notification.author.handle}`,
		replies: null,
		reposts: null,
		likes: null,
		mediaAttachments: [],
		previewCard: null,
	}
}

export type XMedia = {
	media_key: string
	type: string
	url?: string
	preview_image_url?: string
	alt_text?: string
}

export type XTweet = {
	id: string
	text: string
	created_at?: string
	public_metrics?: {
		reply_count?: number
		retweet_count?: number
		like_count?: number
	}
	entities?: {
		urls?: { start: number; expanded_url?: string; display_url?: string }[]
	}
	attachments?: { media_keys?: string[] }
	referenced_tweets?: { type: string; id: string }[]
	in_reply_to_user_id?: string
	author_id?: string
}

export type XUserProfile = {
	id: string
	username: string
	name?: string
	profile_image_url?: string
}

const mapMediaType = (type: string): string => {
	if (type === 'photo') return 'image'
	if (type === 'animated_gif') return 'gifv'
	return type
}

/** Map an X tweet and author to the shared social feed post shape. */
export const mapXTweet = (
	tweet: XTweet,
	author: XUserProfile,
	mediaByKey: Map<string, XMedia>,
	labelOverride?: string | null
) => {
	const isRetweet = tweet.referenced_tweets?.some((ref) => ref.type === 'retweeted')
	const isReply = Boolean(tweet.in_reply_to_user_id)
	const username = author.username
	const authorUrl = `https://x.com/${username}`

	const mediaAttachments = (tweet.attachments?.media_keys || [])
		.map((key) => mediaByKey.get(key))
		.filter((item): item is XMedia => Boolean(item))
		.map((item) => ({
			type: mapMediaType(item.type),
			url: item.url || item.preview_image_url || '',
			previewUrl: item.preview_image_url || item.url,
			description: item.alt_text,
			pageUrl: `https://x.com/${username}/status/${tweet.id}`,
		}))

	const expandedUrl = tweet.entities?.urls?.find((url) => url.start === 0)
	const previewCard = expandedUrl?.expanded_url
		? {
				url: expandedUrl.expanded_url,
				title: expandedUrl.display_url || expandedUrl.expanded_url,
				description: null,
				image: null,
				providerName: null,
			}
		: null

	return {
		id: tweet.id,
		text: tweet.text,
		createdAt: tweet.created_at,
		postUrl: `https://x.com/${username}/status/${tweet.id}`,
		label: labelOverride ?? (isRetweet ? 'Repost' : isReply ? 'Reply' : null),
		replies: tweet.public_metrics?.reply_count ?? 0,
		reposts: tweet.public_metrics?.retweet_count ?? 0,
		likes: tweet.public_metrics?.like_count ?? 0,
		authorUrl,
		avatar: author.profile_image_url,
		displayName: author.name || username,
		handle: `@${username}`,
		mediaAttachments,
		previewCard,
	}
}

/** Index included X media by `media_key`. */
export const mediaByKeyFromIncludes = (includes: { media?: XMedia[] } | undefined): Map<string, XMedia> => {
	return new Map((includes?.media || []).map((item) => [item.media_key, item]))
}

/** Index included X users by id. */
export const usersByIdFromIncludes = (includes: { users?: XUserProfile[] } | undefined): Map<string, XUserProfile> => {
	return new Map((includes?.users || []).map((user) => [user.id, user]))
}

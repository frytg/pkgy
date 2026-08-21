const NOTIFICATION_LABELS: Record<string, string> = {
	favourite: 'Favourite',
	reblog: 'Reblog',
	follow: 'Follow',
	mention: 'Mention',
	poll: 'Poll',
	status: 'Status',
	admin_sign_up: 'Sign up',
	update: 'Update',
}

type MastodonAccount = {
	url: string
	avatar: string
	display_name: string
	username: string
	acct: string
}

type MastodonStatus = {
	id: string
	url: string
	created_at: string
	content: string
	replies_count: number
	reblogs_count: number
	favourites_count: number
	in_reply_to_id?: string | null
	reblog?: MastodonStatus | null
	account: MastodonAccount
	media_attachments?: Array<{
		type: string
		url: string
		preview_url: string
		description?: string
		text_url?: string
	}>
	card?: {
		url: string
		title?: string
		description?: string
		image?: string
		provider_name?: string
	}
}

const mapMediaAttachments = (status: MastodonStatus) => {
	return (status.media_attachments || []).map((attachment) => ({
		type: attachment.type,
		url: attachment.url,
		previewUrl: attachment.preview_url,
		description: attachment.description,
		pageUrl: attachment.text_url || attachment.url,
	}))
}

const mapPreviewCard = (status: MastodonStatus) => {
	const card = status.card
	return card
		? {
				url: card.url,
				title: card.title,
				description: card.description,
				image: card.image,
				providerName: card.provider_name,
			}
		: null
}

/** Map a Mastodon timeline status to the shared social feed post shape. */
export const mapMastodonTimelineStatus = (status: MastodonStatus, instance: string) => {
	const isRepost = Boolean(status.reblog)
	const target = status.reblog || status

	return {
		key: String(status.id),
		statusId: target.id,
		label: isRepost ? 'Repost' : status.in_reply_to_id ? 'Reply' : null,
		authorUrl: target.account.url,
		avatar: target.account.avatar,
		displayName: target.account.display_name || target.account.username,
		handle: `@${target.account.acct}`,
		createdAt: status.created_at,
		content: target.content,
		html: true,
		postUrl: target.url,
		replies: target.replies_count,
		reposts: target.reblogs_count,
		likes: target.favourites_count,
		crossPostTo: {
			name: 'social-compose',
			query: { mastodonId: target.id, mastodonInstance: instance },
		},
		mediaAttachments: mapMediaAttachments(target),
		previewCard: mapPreviewCard(target),
	}
}

/** Map a Mastodon notification to the shared social feed post shape. */
export const mapMastodonNotification = (
	notification: {
		id: string
		type: string
		created_at: string
		account: MastodonAccount
		status?: MastodonStatus | null
	},
	instance: string
) => {
	const label = NOTIFICATION_LABELS[notification.type] || notification.type

	if (notification.status) {
		const isRepost = Boolean(notification.status.reblog)
		const target = notification.status.reblog || notification.status

		return {
			key: String(notification.id),
			statusId: target.id,
			label,
			authorUrl: notification.account.url,
			avatar: notification.account.avatar,
			displayName: notification.account.display_name || notification.account.username,
			handle: `@${notification.account.acct}`,
			createdAt: notification.created_at,
			content: target.content,
			html: true,
			postUrl: target.url,
			replies: isRepost ? null : target.replies_count,
			reposts: isRepost ? null : target.reblogs_count,
			likes: isRepost ? null : target.favourites_count,
			crossPostTo: {
				name: 'social-compose',
				query: { mastodonId: target.id, mastodonInstance: instance },
			},
			mediaAttachments: mapMediaAttachments(target),
			previewCard: mapPreviewCard(target),
		}
	}

	return {
		key: String(notification.id),
		label,
		authorUrl: notification.account.url,
		avatar: notification.account.avatar,
		displayName: notification.account.display_name || notification.account.username,
		handle: `@${notification.account.acct}`,
		createdAt: notification.created_at,
		content: notification.type === 'follow' ? 'Followed you' : label,
		html: false,
		postUrl: notification.account.url,
		replies: null,
		reposts: null,
		likes: null,
		mediaAttachments: [],
		previewCard: null,
	}
}

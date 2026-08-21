/** Bluesky AppView audience for OAuth rpc scopes (URL-encoded `#bsky_appview`). */
const BSKY_APPVIEW_AUD = 'did:web:api.bsky.app%23bsky_appview'

/** Build an AppView RPC scope string for Bluesky OAuth. */
const appviewRpc = (lxm: string) => `rpc:${lxm}?aud=${BSKY_APPVIEW_AUD}`

/**
 * Scopes declared in client metadata and requested at Bluesky sign-in.
 * Covers profile lookup, timeline/notifications reads, posting, and media upload.
 */
export const BLUESKY_OAUTH_SCOPE = [
	'atproto',
	appviewRpc('app.bsky.actor.getProfile'),
	appviewRpc('app.bsky.feed.getTimeline'),
	appviewRpc('app.bsky.notification.listNotifications'),
	appviewRpc('app.bsky.feed.getPosts'),
	'repo:app.bsky.feed.post',
	'blob:*/*',
].join(' ')

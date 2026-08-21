const INSTANCE_HOST_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i

/** Strip scheme, path, and whitespace from a Mastodon instance hostname. */
export const normalizeMastodonInstance = (raw: string | undefined | null): string | null => {
	if (!raw) return null
	const trimmed = raw
		.trim()
		.replace(/^https?:\/\//i, '')
		.replace(/\/.*$/, '')
		.replace(/\s+/g, '')
	return trimmed || null
}

/** Return whether `instance` is a valid Mastodon instance hostname. */
export const isValidMastodonInstanceHost = (instance: string): boolean => {
	return INSTANCE_HOST_PATTERN.test(instance)
}

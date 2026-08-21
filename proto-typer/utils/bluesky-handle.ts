const HANDLE_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i
const DID_PATTERN = /^did:[a-z0-9]+:[a-zA-Z0-9._:%-]+$/i

/** Trim whitespace and leading `@` from a Bluesky handle or DID string. */
export const normalizeBlueskyHandle = (raw: string | undefined | null): string | null => {
	if (!raw) return null
	const trimmed = raw.trim().replace(/^@+/, '').replace(/\s+/g, '')
	return trimmed || null
}

/** Return whether `handle` matches Bluesky handle or DID syntax. */
export const isValidBlueskyHandle = (handle: string): boolean => {
	return HANDLE_PATTERN.test(handle) || DID_PATTERN.test(handle)
}

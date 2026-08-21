import { normalizeBlueskyHandle } from './bluesky-handle.ts'
import { normalizeMastodonInstance } from './mastodon-instance.ts'

const RECENT_BLUESKY_HANDLES_KEY = 'proto-typer-recent-bluesky-handles'
const RECENT_MASTODON_INSTANCES_KEY = 'proto-typer-recent-mastodon-instances'
const LEGACY_BLUESKY_HANDLE_KEY = 'posted-recent-bluesky-handle'
const LEGACY_MASTODON_INSTANCE_KEY = 'posted-recent-mastodon-instance'
const RENAMED_BLUESKY_HANDLES_KEY = 'posted-recent-bluesky-handles'
const RENAMED_MASTODON_INSTANCES_KEY = 'posted-recent-mastodon-instances'
const MAX_RECENT = 5

const safeGetItem = (key: string): string | null => {
	try {
		return localStorage.getItem(key)
	} catch {
		return null
	}
}

const safeSetItem = (key: string, value: string): void => {
	try {
		localStorage.setItem(key, value)
	} catch {}
}

const safeRemoveItem = (key: string): void => {
	try {
		localStorage.removeItem(key)
	} catch {}
}

const readStringArray = (key: string): string[] => {
	const stored = safeGetItem(key)
	if (!stored) return []

	try {
		const parsed: unknown = JSON.parse(stored)
		if (Array.isArray(parsed)) {
			return parsed.filter((item): item is string => typeof item === 'string')
		}
	} catch {}

	return []
}

const writeStringArray = (key: string, items: string[]): void => {
	safeSetItem(key, JSON.stringify(items))
}

const migrateRenamedArray = (key: string, renamedKey: string): string[] => {
	const existing = readStringArray(key)
	if (existing.length > 0) return existing

	const renamed = readStringArray(renamedKey)
	if (renamed.length === 0) return []

	writeStringArray(key, renamed)
	safeRemoveItem(renamedKey)
	return renamed
}

const migrateLegacyValue = (key: string, legacyKey: string, normalize: (value: string) => string | null): string[] => {
	const existing = readStringArray(key)
	if (existing.length > 0) return existing

	const legacy = safeGetItem(legacyKey)
	if (!legacy) return []

	const normalized = normalize(legacy)
	if (!normalized) return []

	writeStringArray(key, [normalized])
	safeRemoveItem(legacyKey)
	return [normalized]
}

const normalizeStringArray = (items: string[], normalize: (value: string) => string | null): string[] => {
	const seen = new Set<string>()
	const normalized: string[] = []

	for (const item of items) {
		const value = normalize(item)
		if (!value || seen.has(value)) continue
		seen.add(value)
		normalized.push(value)
	}

	return normalized
}

/** Recently used Bluesky handles from localStorage (newest first). */
export const getRecentBlueskyHandles = (): string[] => {
	const items = migrateRenamedArray(RECENT_BLUESKY_HANDLES_KEY, RENAMED_BLUESKY_HANDLES_KEY)
	if (items.length > 0) {
		return normalizeStringArray(items, normalizeBlueskyHandle)
	}

	const migrated = migrateLegacyValue(RECENT_BLUESKY_HANDLES_KEY, LEGACY_BLUESKY_HANDLE_KEY, normalizeBlueskyHandle)
	return normalizeStringArray(migrated, normalizeBlueskyHandle)
}

/** Prepend a Bluesky handle to the recent list (deduped, capped at five). */
export const addRecentBlueskyHandle = (handle: string): void => {
	const normalized = normalizeBlueskyHandle(handle)
	if (!normalized) return

	const updated = [normalized, ...getRecentBlueskyHandles().filter((item) => item !== normalized)].slice(0, MAX_RECENT)

	writeStringArray(RECENT_BLUESKY_HANDLES_KEY, updated)
}

/** Clear stored recent Bluesky handles (including legacy keys). */
export const clearRecentBlueskyHandles = (): void => {
	safeRemoveItem(RECENT_BLUESKY_HANDLES_KEY)
	safeRemoveItem(RENAMED_BLUESKY_HANDLES_KEY)
	safeRemoveItem(LEGACY_BLUESKY_HANDLE_KEY)
}

/** Recently used Mastodon instance hostnames from localStorage (newest first). */
export const getRecentMastodonInstances = (): string[] => {
	const items = migrateRenamedArray(RECENT_MASTODON_INSTANCES_KEY, RENAMED_MASTODON_INSTANCES_KEY)
	if (items.length > 0) {
		return normalizeStringArray(items, normalizeMastodonInstance)
	}

	const migrated = migrateLegacyValue(
		RECENT_MASTODON_INSTANCES_KEY,
		LEGACY_MASTODON_INSTANCE_KEY,
		normalizeMastodonInstance
	)
	return normalizeStringArray(migrated, normalizeMastodonInstance)
}

/** Prepend a Mastodon instance hostname to the recent list (deduped, capped at five). */
export const addRecentMastodonInstance = (instance: string): void => {
	const normalized = normalizeMastodonInstance(instance)
	if (!normalized) return

	const updated = [normalized, ...getRecentMastodonInstances().filter((item) => item !== normalized)].slice(
		0,
		MAX_RECENT
	)

	writeStringArray(RECENT_MASTODON_INSTANCES_KEY, updated)
}

/** Clear stored recent Mastodon instances (including legacy keys). */
export const clearRecentMastodonInstances = (): void => {
	safeRemoveItem(RECENT_MASTODON_INSTANCES_KEY)
	safeRemoveItem(RENAMED_MASTODON_INSTANCES_KEY)
	safeRemoveItem(LEGACY_MASTODON_INSTANCE_KEY)
}

/** Clear all recent Bluesky handles and Mastodon instances. */
export const clearAllRecentAccounts = (): void => {
	clearRecentBlueskyHandles()
	clearRecentMastodonInstances()
}

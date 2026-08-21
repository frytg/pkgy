import type { Context } from '@hono/hono'

import { COOKIE_MASTODON } from '../../constants.ts'
import { getPlatformCookie, type MastodonCookie } from './platform-cookies.ts'

export type MastodonCredentials = {
	instance: string
	accessToken: string
	acct: string
	username: string
}

type CredentialsResult = { credentials: MastodonCredentials } | { error: string; status: 503 | 401 }

/** Read Mastodon credentials from the signed session cookie. */
export const getMastodonCredentials = (c: Context): CredentialsResult => {
	const stored = getPlatformCookie<MastodonCookie>(c, COOKIE_MASTODON)
	if (!stored?.instance || !stored.accessToken) {
		return { error: 'Mastodon not connected — connect your profile', status: 503 }
	}

	return {
		credentials: {
			instance: stored.instance,
			accessToken: stored.accessToken,
			acct: stored.acct,
			username: stored.username,
		},
	}
}

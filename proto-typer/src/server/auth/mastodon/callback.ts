import process from 'node:process'
import { URLSearchParams } from 'node:url'
import logger from '@frytg/logger'
import type { Context } from '@hono/hono'
import undici from 'undici'

import { COOKIE_MASTODON, COOKIE_MASTODON_OAUTH } from '../../../constants.ts'
import {
	clearPlatformCookie,
	getPlatformCookie,
	setPlatformCookie,
	type MastodonOAuthPending,
} from '../../lib/platform-cookies.ts'

const source = 'auth/mastodon/callback'

const failWithErrorCode = (c: Context, text: string): Response => {
	const params = new URLSearchParams({ error: text })
	return c.redirect(`/accounts?${params.toString()}`)
}

export default async (c: Context): Promise<Response> => {
	try {
		const pending = getPlatformCookie<MastodonOAuthPending>(c, COOKIE_MASTODON_OAUTH)
		if (!pending) {
			return failWithErrorCode(c, 'mastodon-oauth-expired')
		}

		const code = c.req.query('code')
		if (!code) {
			return failWithErrorCode(c, 'missing-code')
		}

		const url = new URL(c.req.url)
		const scheme = process.env.URL_SCHEME || 'https'
		const redirectUri = `${scheme}://${url.host}/auth/mastodon/callback`

		const params = new URLSearchParams({
			code,
			grant_type: 'authorization_code',
			client_id: pending.clientId,
			client_secret: pending.clientSecret,
			redirect_uri: redirectUri,
		})

		const tokenRes = await undici.fetch(`https://${pending.instance}/oauth/token`, {
			method: 'POST',
			body: params.toString(),
			headers: {
				'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
			},
		})

		if (!tokenRes.ok) {
			const response = await tokenRes.text()
			logger.error({
				message: `failed exchanging mastodon auth code > ${tokenRes.status}`,
				source,
				data: { response, code },
			})
			return failWithErrorCode(c, 'failed-mastodon-token')
		}

		const tokens = (await tokenRes.json()) as { access_token: string; scope?: string }
		const profileRes = await undici.fetch(`https://${pending.instance}/api/v1/accounts/verify_credentials`, {
			headers: { Authorization: `Bearer ${tokens.access_token}` },
		})

		if (!profileRes.ok) {
			const response = await profileRes.text()
			logger.error({
				message: `failed loading mastodon profile > ${profileRes.status}`,
				source,
				data: { response, code },
			})
			return failWithErrorCode(c, 'failed-mastodon-profile')
		}

		const profile = (await profileRes.json()) as { acct: string; username: string }

		setPlatformCookie(c, COOKIE_MASTODON, {
			instance: pending.instance,
			accessToken: tokens.access_token,
			acct: profile.acct,
			username: profile.username,
			scope: tokens.scope,
		})
		clearPlatformCookie(c, COOKIE_MASTODON_OAUTH)

		logger.info({
			message: 'connected mastodon account',
			source,
			data: { instance: pending.instance, acct: profile.acct },
		})

		return c.redirect('/social/compose')
	} catch (error) {
		logger.error({
			message: 'failed to connect mastodon account',
			source,
			error,
		})
		return failWithErrorCode(c, 'failed-mastodon-auth')
	}
}

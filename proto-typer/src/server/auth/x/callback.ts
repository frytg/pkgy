import process from 'node:process'
import { URLSearchParams } from 'node:url'
import { getRequiredEnv } from '@frytg/check-required-env/get'
import logger from '@frytg/logger'
import type { Context } from '@hono/hono'
import { deleteCookie, getCookie } from '@hono/hono/cookie'
import undici from 'undici'

import { COOKIE_X, COOKIE_X_PKCE } from '../../../constants.ts'
import { setPlatformCookie } from '../../lib/platform-cookies.ts'
import { xAccessTokenExpiresAt } from '../../api/x/session.ts'

const source = 'auth/x/callback'

const failWithErrorCode = (c: Context, text: string): Response => {
	const params = new URLSearchParams({ error: text })
	return c.redirect(`/social/compose?${params.toString()}`)
}

export default async (c: Context): Promise<Response> => {
	try {
		const code = c.req.query('code')
		if (!code) {
			return failWithErrorCode(c, 'missing-code')
		}

		const codeVerifier = getCookie(c, COOKIE_X_PKCE)
		if (!codeVerifier) {
			return failWithErrorCode(c, 'missing-code-verifier')
		}

		const url = new URL(c.req.url)
		const scheme = process.env.URL_SCHEME || 'https'
		const redirectUri = `${scheme}://${url.host}/auth/x/callback`

		const params = new URLSearchParams({
			code,
			grant_type: 'authorization_code',
			redirect_uri: redirectUri,
			code_verifier: codeVerifier,
		})

		const basicAuth = Buffer.from(
			`${getRequiredEnv('X_OAUTH_CLIENT_ID')}:${getRequiredEnv('X_OAUTH_CLIENT_SECRET')}`
		).toString('base64')
		const tokenRes = await undici.fetch('https://api.x.com/2/oauth2/token', {
			method: 'POST',
			body: params.toString(),
			headers: {
				'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
				Authorization: `Basic ${basicAuth}`,
			},
		})

		deleteCookie(c, COOKIE_X_PKCE, { path: '/auth/x' })

		if (!tokenRes.ok) {
			const response = await tokenRes.text()
			logger.error({
				message: `failed exchanging x auth code > ${tokenRes.status}`,
				source,
				data: { response, code },
			})
			return failWithErrorCode(c, 'failed-x-token')
		}

		const tokens = (await tokenRes.json()) as {
			access_token: string
			refresh_token: string
			expires_in?: number
		}
		const profileRes = await undici.fetch('https://api.x.com/2/users/me', {
			headers: { Authorization: `Bearer ${tokens.access_token}` },
		})

		if (!profileRes.ok) {
			const response = await profileRes.text()
			logger.error({
				message: `failed loading x profile > ${profileRes.status}`,
				source,
				data: { response, code },
			})
			return failWithErrorCode(c, 'failed-x-profile')
		}

		const profile = (await profileRes.json()) as { data?: { username?: string } }

		setPlatformCookie(c, COOKIE_X, {
			accessToken: tokens.access_token,
			refreshToken: tokens.refresh_token,
			username: profile.data?.username,
			accessTokenExpiresAt: xAccessTokenExpiresAt(tokens.expires_in),
		})

		logger.info({
			message: 'connected x account',
			source,
			data: { username: profile.data?.username },
		})

		return c.redirect('/social/compose')
	} catch (error) {
		logger.error({
			message: 'failed to connect x account',
			source,
			error,
		})
		return failWithErrorCode(c, 'failed-x-auth')
	}
}

import process from 'node:process'
import { URLSearchParams } from 'node:url'
import { getRequiredEnv } from '@frytg/check-required-env/get'
import logger from '@frytg/logger'
import type { Context } from '@hono/hono'
import { setCookie } from '@hono/hono/cookie'

import { COOKIE_X_PKCE } from '../../../constants.ts'
import { generateCodeChallenge, generateCodeVerifier } from './pkce.ts'

const X_SCOPES = 'tweet.read tweet.write users.read offline.access media.write'
const source = 'auth/x/authorize'

export default (c: Context): Response => {
	const url = new URL(c.req.url)
	const scheme = process.env.URL_SCHEME || 'https'
	const redirectUri = `${scheme}://${url.host}/auth/x/callback`

	const codeVerifier = generateCodeVerifier()
	const codeChallenge = generateCodeChallenge(codeVerifier)

	const requestParams = new URLSearchParams({
		response_type: 'code',
		client_id: getRequiredEnv('X_OAUTH_CLIENT_ID'),
		redirect_uri: redirectUri,
		scope: X_SCOPES,
		state: crypto.randomUUID(),
		code_challenge: codeChallenge,
		code_challenge_method: 'S256',
	})

	setCookie(c, COOKIE_X_PKCE, codeVerifier, {
		path: '/auth/x',
		httpOnly: true,
		sameSite: 'Lax',
		maxAge: 600,
		secure: process.env.SECURE_COOKIES === 'true',
	})

	logger.log({
		level: 'info',
		message: 'authorize x auth',
		source,
		data: { redirectUri },
	})

	return c.redirect(`https://x.com/i/oauth2/authorize?${requestParams.toString()}`)
}

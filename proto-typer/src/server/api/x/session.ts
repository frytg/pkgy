import { URLSearchParams } from 'node:url'
import { getRequiredEnv } from '@frytg/check-required-env/get'
import { getNow, parseISO } from '@frytg/dates'
import logger from '@frytg/logger'
import type { Context } from '@hono/hono'
import undici from 'undici'

import { COOKIE_X } from '../../../constants.ts'
import { clearPlatformCookie, getPlatformCookie, setPlatformCookie, type XCookie } from '../../lib/platform-cookies.ts'

const TOKEN_URL = 'https://api.x.com/2/oauth2/token'
const REFRESH_BUFFER_MINUTES = 5
const source = 'api/x/session'

type TokenResponse = {
	access_token: string
	refresh_token?: string
	expires_in?: number
}

export type XAccessTokenResult = { accessToken: string } | { error: string; status: 401 | 503 | 502 }

const notConnected: XAccessTokenResult = {
	error: 'X not connected — connect your profile',
	status: 503,
}

const reconnectRequired: XAccessTokenResult = {
	error: 'X session expired — please reconnect',
	status: 401,
}

const tokenExpiresSoon = (expiresAt: string | undefined): boolean => {
	if (!expiresAt) return false
	return parseISO(expiresAt) <= getNow().plus({ minutes: REFRESH_BUFFER_MINUTES })
}

const expiresAtFromToken = (expiresIn: number | undefined): string | undefined => {
	if (!expiresIn) return undefined
	return getNow().plus({ seconds: expiresIn }).toISO()
}

const exchangeRefreshToken = async (refreshToken: string): Promise<TokenResponse | null> => {
	const basicAuth = Buffer.from(
		`${getRequiredEnv('X_OAUTH_CLIENT_ID')}:${getRequiredEnv('X_OAUTH_CLIENT_SECRET')}`
	).toString('base64')

	const params = new URLSearchParams({
		grant_type: 'refresh_token',
		refresh_token: refreshToken,
	})

	const tokenRes = await undici.fetch(TOKEN_URL, {
		method: 'POST',
		body: params.toString(),
		headers: {
			'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
			Authorization: `Basic ${basicAuth}`,
		},
	})

	if (!tokenRes.ok) {
		logger.error({
			message: 'x token refresh failed',
			source,
			data: { status: tokenRes.status, body: await tokenRes.text() },
		})
		return null
	}

	return (await tokenRes.json()) as TokenResponse
}

const persistXCookie = (c: Context, stored: XCookie, tokens: TokenResponse): void => {
	setPlatformCookie(c, COOKIE_X, {
		accessToken: tokens.access_token,
		refreshToken: tokens.refresh_token || stored.refreshToken,
		username: stored.username,
		accessTokenExpiresAt: expiresAtFromToken(tokens.expires_in),
	})
}

const refreshAndPersist = async (c: Context, stored: XCookie): Promise<XAccessTokenResult> => {
	if (!stored.refreshToken) {
		clearPlatformCookie(c, COOKIE_X)
		return reconnectRequired
	}

	const tokens = await exchangeRefreshToken(stored.refreshToken)
	if (!tokens?.access_token) {
		clearPlatformCookie(c, COOKIE_X)
		return reconnectRequired
	}

	persistXCookie(c, stored, tokens)
	return { accessToken: tokens.access_token }
}

/** Resolve a valid X access token from the session cookie, refreshing when needed. */
export const getXAccessToken = async (c: Context): Promise<XAccessTokenResult> => {
	const stored = getPlatformCookie<XCookie>(c, COOKIE_X)
	if (!stored?.accessToken) {
		return notConnected
	}

	if (tokenExpiresSoon(stored.accessTokenExpiresAt)) {
		return refreshAndPersist(c, stored)
	}

	return { accessToken: stored.accessToken }
}

/** Authenticated fetch to the X API with automatic token refresh on 401. */
export const xApiFetch = async (c: Context, url: string | URL, init: RequestInit = {}): Promise<Response> => {
	const tokenResult = await getXAccessToken(c)
	if ('error' in tokenResult) {
		return new Response(JSON.stringify({ error: tokenResult.error }), {
			status: tokenResult.status,
			headers: { 'Content-Type': 'application/json' },
		})
	}

	const headers = new Headers(init.headers)
	headers.set('Authorization', `Bearer ${tokenResult.accessToken}`)

	let response = await undici.fetch(url, { ...init, headers })

	if (response.status !== 401) {
		return response
	}

	const stored = getPlatformCookie<XCookie>(c, COOKIE_X)
	if (!stored?.refreshToken) {
		return response
	}

	const refreshResult = await refreshAndPersist(c, stored)
	if ('error' in refreshResult) {
		return response
	}

	headers.set('Authorization', `Bearer ${refreshResult.accessToken}`)
	response = await undici.fetch(url, { ...init, headers })

	return response
}

/** ISO expiry timestamp from an X token `expires_in` value. */
export const xAccessTokenExpiresAt = (expiresIn: number | undefined): string | undefined => {
	return expiresAtFromToken(expiresIn)
}

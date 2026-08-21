import process from 'node:process'
import { checkRequiredEnv } from '@frytg/check-required-env'
import { getNow } from '@frytg/dates'
import type { Context } from '@hono/hono'
import { deleteCookie, getCookie, setCookie } from '@hono/hono/cookie'

import { COOKIE_MAX_AGE } from '../../constants.ts'
import { jwtSign, jwtVerify } from '../../../utils/crypto.js'

checkRequiredEnv('JWT_SECRET')

export type MastodonCookie = {
	instance: string
	accessToken: string
	acct: string
	username: string
	scope?: string
	expIso: string
}

export type XCookie = {
	accessToken: string
	refreshToken: string
	username?: string
	accessTokenExpiresAt?: string
	expIso: string
}

export type MastodonOAuthPending = {
	instance: string
	clientId: string
	clientSecret: string
	expIso: string
}

const cookieOptions = (maxAge = COOKIE_MAX_AGE) => {
	return {
		httpOnly: true,
		sameSite: 'Lax' as const,
		secure: process.env.SECURE_COOKIES === 'true',
		path: '/',
		maxAge, // in seconds
	}
}

/** Set a signed httpOnly platform credential cookie on the response. */
export const setPlatformCookie = (
	c: Context,
	name: string,
	payload: Record<string, unknown>,
	maxAge?: number
): void => {
	const expIso = getNow()
		.plus({ seconds: maxAge || COOKIE_MAX_AGE })
		.toISO()
	const token = jwtSign({ ...payload, expIso }, process.env.JWT_SECRET)
	setCookie(c, name, token, cookieOptions(maxAge || COOKIE_MAX_AGE))
}

/** Read and verify a signed platform credential cookie, or `null` if missing/invalid. */
export const getPlatformCookie = <T extends { expIso: string }>(c: Context, name: string): T | null => {
	const token = getCookie(c, name)
	if (!token) return null
	const payload = jwtVerify(token, process.env.JWT_SECRET)
	if (!payload) return null
	return payload as T
}

/** Clear a platform credential cookie. */
export const clearPlatformCookie = (c: Context, name: string): void => {
	deleteCookie(c, name, { path: '/' })
}

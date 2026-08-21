import process from 'node:process'
import { URLSearchParams } from 'node:url'
import logger from '@frytg/logger'
import type { Context } from '@hono/hono'
import undici from 'undici'

import { COOKIE_MASTODON_OAUTH } from '../../../constants.ts'
import { isValidMastodonInstanceHost, normalizeMastodonInstance } from '../../lib/mastodon-instance.ts'
import { setPlatformCookie, type MastodonOAuthPending } from '../../lib/platform-cookies.ts'

const MASTODON_SCOPES = 'read profile write:media write:statuses'
const source = 'auth/mastodon/authorize'

const redirectWithError = (c: Context, code: string): Response => {
	const params = new URLSearchParams({ error: code })
	return c.redirect(`/accounts?${params.toString()}`)
}

const instanceReachable = async (instance: string): Promise<boolean> => {
	try {
		const response = await undici.fetch(`https://${instance}/api/v1/instance`, {
			headers: { Accept: 'application/json' },
		})
		return response.ok
	} catch {
		return false
	}
}

const registerOAuthApp = async (
	instance: string,
	redirectUri: string
): Promise<{ clientId: string; clientSecret: string } | null> => {
	const appRes = await undici.fetch(`https://${instance}/api/v1/apps`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({
			client_name: 'proto-typer',
			redirect_uris: redirectUri,
			scopes: MASTODON_SCOPES,
			website: redirectUri,
		}),
	})

	if (!appRes.ok) {
		logger.error({
			message: 'mastodon app registration failed',
			source,
			data: { status: appRes.status, body: await appRes.text(), instance },
		})
		return null
	}

	const app = (await appRes.json()) as { client_id?: string; client_secret?: string }
	if (!app.client_id || !app.client_secret) return null
	return { clientId: app.client_id, clientSecret: app.client_secret }
}

const resolveOAuthCredentials = async (
	instance: string,
	redirectUri: string
): Promise<{ clientId: string; clientSecret: string } | null> => {
	const registered = await registerOAuthApp(instance, redirectUri)
	if (registered) return registered

	return null
}

export default async (c: Context): Promise<Response> => {
	const instance = normalizeMastodonInstance(c.req.query('instance'))

	if (!instance) {
		return redirectWithError(c, 'mastodon-instance-required')
	}

	if (!isValidMastodonInstanceHost(instance)) {
		return redirectWithError(c, 'mastodon-instance-invalid')
	}

	if (!(await instanceReachable(instance))) {
		return redirectWithError(c, 'mastodon-unknown-instance')
	}

	const url = new URL(c.req.url)
	const scheme = process.env.URL_SCHEME || 'https'
	const redirectUri = `${scheme}://${url.host}/auth/mastodon/callback`

	const credentials = await resolveOAuthCredentials(instance, redirectUri)
	if (!credentials) {
		return redirectWithError(c, 'mastodon-registration-failed')
	}

	setPlatformCookie(
		c,
		COOKIE_MASTODON_OAUTH,
		{
			instance,
			clientId: credentials.clientId,
			clientSecret: credentials.clientSecret,
		} satisfies Omit<MastodonOAuthPending, 'expIso'>,
		600
	)

	const requestParams = new URLSearchParams({
		client_id: credentials.clientId,
		redirect_uri: redirectUri,
		response_type: 'code',
		scope: MASTODON_SCOPES,
	})

	logger.log({
		level: 'info',
		message: 'authorize mastodon auth',
		source,
		data: { instance, redirectUri },
	})

	return c.redirect(`https://${instance}/oauth/authorize?${requestParams.toString()}`)
}

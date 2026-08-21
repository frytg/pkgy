import process from 'node:process'
import { buildAtprotoLoopbackClientMetadata, type OAuthClientMetadataInput } from '@atproto/oauth-types'

import { BLUESKY_OAUTH_SCOPE } from '../../../utils/bluesky-oauth-scope.ts'
import config from '../../config.ts'

/** Public HTTPS origin from SERVICE_HOST (scheme ensured, no trailing slash). */
const normalizeServiceHost = (raw?: string): string | undefined => {
	const value = raw?.trim()
	if (!value) return undefined

	let origin = value.replace(/\/+$/, '')
	if (!/^https?:\/\//i.test(origin)) {
		origin = `https://${origin}`
	}
	return origin
}

/** Resolved public service origin, if SERVICE_HOST is set. */
const serviceHost = (): string | undefined => {
	return normalizeServiceHost(process.env.SERVICE_HOST)
}

/** Bluesky OAuth callback URL for the current deployment. */
const blueskyRedirectUri = (): string => {
	const host = serviceHost()
	if (host) {
		return `${host}/auth/bluesky/callback`
	}

	return `http://127.0.0.1:${config.port}/auth/bluesky/callback`
}

/** OAuth client metadata served at `/oauth-client-metadata.json`. */
export const getBlueskyOAuthClientMetadata = async (): Promise<OAuthClientMetadataInput> => {
	const redirectUri = blueskyRedirectUri()
	const host = serviceHost()
	if (host) {
		return {
			client_id: `${host}/oauth-client-metadata.json`,
			client_name: 'proto-typer',
			client_uri: host,
			redirect_uris: [redirectUri],
			grant_types: ['authorization_code', 'refresh_token'],
			response_types: ['code'],
			scope: BLUESKY_OAUTH_SCOPE,
			token_endpoint_auth_method: 'none',
			application_type: 'web',
			dpop_bound_access_tokens: true,
		}
	}

	return buildAtprotoLoopbackClientMetadata({
		scope: BLUESKY_OAUTH_SCOPE,
		redirect_uris: [redirectUri],
	})
}

/** JWKS document for Bluesky OAuth (empty; DPoP-only public client). */
export const getBlueskyOAuthJwks = async () => {
	return { keys: [] as const[] }
}

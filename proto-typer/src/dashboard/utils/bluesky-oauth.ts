import { Agent } from '@atproto/api'
import { BrowserOAuthClient } from '@atproto/oauth-client-browser'
import { buildAtprotoLoopbackClientMetadata } from '@atproto/oauth-types'

import { BLUESKY_OAUTH_SCOPE } from '../../../utils/bluesky-oauth-scope.ts'
import { BLUESKY_ENTRYWAY_URL } from '../../constants.ts'

let oauthClient: BrowserOAuthClient | null = null

const isLoopbackHost = (hostname: string): boolean => {
	return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]'
}

/** OAuth redirect URI for the current browser origin. */
const blueskyCallbackRedirectUri = (): string => {
	const { protocol, port } = window.location
	const hostname = window.location.hostname === 'localhost' ? '127.0.0.1' : window.location.hostname
	const portSuffix = port ? `:${port}` : ''
	return `${protocol}//${hostname}${portSuffix}/auth/bluesky/callback`
}

const loopbackClientMetadata = () => {
	return buildAtprotoLoopbackClientMetadata({
		scope: BLUESKY_OAUTH_SCOPE,
		redirect_uris: [blueskyCallbackRedirectUri()],
	})
}

/** Shared browser OAuth client (loopback metadata locally, hosted metadata in production). */
export const getBlueskyOAuthClient = async (): Promise<BrowserOAuthClient> => {
	if (oauthClient) return oauthClient

	const handleResolver = BLUESKY_ENTRYWAY_URL

	if (isLoopbackHost(window.location.hostname)) {
		oauthClient = new BrowserOAuthClient({
			handleResolver,
			clientMetadata: loopbackClientMetadata(),
		})
		return oauthClient
	}

	oauthClient = await BrowserOAuthClient.load({
		clientId: `${window.location.origin}/oauth-client-metadata.json`,
		handleResolver,
	})

	return oauthClient
}

/** Start Bluesky OAuth sign-in for the given handle. */
export const startBlueskySignIn = async (handle: string): Promise<void> => {
	const client = await getBlueskyOAuthClient()
	await client.signInRedirect(handle, { scope: BLUESKY_OAUTH_SCOPE })
}

/** Finish OAuth on the callback page and return the signed-in DID and handle. */
export const completeBlueskyCallback = async (): Promise<{ did: string; handle?: string }> => {
	const client = await getBlueskyOAuthClient()
	const params = client.readCallbackParams()
	if (!params) {
		throw new Error('No OAuth callback parameters found in the URL')
	}

	const result = await client.initCallback(params)
	let handle: string | undefined

	try {
		const profile = await new Agent(result.session).getProfile({ actor: result.session.did })
		handle = profile.data.handle
	} catch {}

	return { did: result.session.did, handle }
}

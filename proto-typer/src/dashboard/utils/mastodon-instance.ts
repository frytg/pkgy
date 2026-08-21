export { isValidMastodonInstanceHost, normalizeMastodonInstance } from '../../../utils/mastodon-instance.ts'

export const MASTODON_AUTH_ERRORS: Record<string, string> = {
	'mastodon-instance-required': 'Enter a Mastodon instance hostname to connect.',
	'mastodon-instance-invalid': 'Enter a valid instance hostname (for example mastodon.social).',
	'mastodon-unknown-instance': 'Could not reach that Mastodon instance. Check the hostname and try again.',
	'mastodon-registration-failed': 'Could not register an OAuth app on that instance. It may block third-party apps.',
	'mastodon-not-configured': 'Mastodon OAuth is not available for that instance.',
	'mastodon-oauth-expired': 'Mastodon sign-in expired. Try connecting again.',
	'missing-code': 'Mastodon sign-in was cancelled or incomplete.',
	'failed-mastodon-token': 'Mastodon token exchange failed. Try connecting again.',
	'failed-mastodon-profile': 'Connected to Mastodon but could not load your profile.',
	'failed-mastodon-auth': 'Mastodon sign-in failed. Try again.',
}

/** Human-readable message for a Mastodon OAuth error code from the query string. */
export const mastodonAuthErrorMessage = (code: string | undefined | null): string | null => {
	if (!code) return null
	return MASTODON_AUTH_ERRORS[code] || code.replaceAll('-', ' ')
}

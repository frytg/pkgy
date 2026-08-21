/** Public source repository URL. */
export const SOURCE_URL = 'https://tangled.org/frytg.digital/proto-typer'

/** Author Bluesky profile. */
export const BLUESKY_URL = 'https://bsky.app/profile/frytg.digital'

/** Author Mastodon profile. */
export const MASTODON_URL = 'https://beoriginal.social/@frytg'

/** Site terms and legal pages. */
export const TERMS_URL = 'https://www.frytg.digital/legal/'

/** Bluesky account signup (eurosky). */
export const EUROSKY_ACCOUNTS_URL = 'https://eurosky.tech/accounts/'

/** Mastodon instance directory. */
export const INSTANCES_SOCIAL_URL = 'https://instances.social'

/** PDS used to resolve Bluesky handles during OAuth. */
export const BLUESKY_ENTRYWAY_URL = 'https://pds.frytg.digital'

/** Mastodon instance used for peer search API proxy. */
export const PEERS_SEARCH_HOST = 'beoriginal.social'

/** Signed httpOnly cookie for Mastodon credentials. */
export const COOKIE_MASTODON = 'x-proto-typer-mastodon'

/** Signed httpOnly cookie for X credentials. */
export const COOKIE_X = 'x-proto-typer-x'

/** Short-lived cookie for in-progress Mastodon OAuth. */
export const COOKIE_MASTODON_OAUTH = 'x-proto-typer-mastodon-oauth'

/** Short-lived cookie for X OAuth PKCE verifier. */
export const COOKIE_X_PKCE = 'x-proto-typer-x-pkce'

/** Default max-age for platform credential cookies (1 year, seconds). */
export const COOKIE_MAX_AGE = 60 * 60 * 24 * 365

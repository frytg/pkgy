import logger from '@frytg/logger'
import type { Context } from '@hono/hono'
import undici from 'undici'

import { getMastodonCredentials } from '../../lib/mastodon-auth.ts'

const source = 'api/mastodon/verify'

type MastodonProfile = {
	acct: string
}

export default async (c: Context) => {
	try {
		const credResult = getMastodonCredentials(c)
		if ('error' in credResult) {
			return c.json({ ok: false, error: credResult.error }, credResult.status)
		}

		const { instance, accessToken, acct } = credResult.credentials
		const profileRes = await undici.fetch(`https://${instance}/api/v1/accounts/verify_credentials`, {
			headers: { Authorization: `Bearer ${accessToken}` },
		})

		if (!profileRes.ok) {
			logger.error({
				message: 'mastodon verify_credentials failed',
				source,
				data: { status: profileRes.status, body: await profileRes.text() },
			})
			return c.json(
				{ ok: false, error: 'Mastodon session expired — please reconnect' },
				profileRes.status === 401 ? 401 : 502
			)
		}

		const profile = (await profileRes.json()) as MastodonProfile
		return c.json({ ok: true, acct: profile.acct || acct, instance })
	} catch (error) {
		logger.error({ message: 'mastodon verify failed', source, error })
		return c.json({ ok: false, error: 'Error' }, 500)
	}
}

import logger from '@frytg/logger'
import type { Context } from '@hono/hono'

import { getXAccessToken, xApiFetch } from './session.ts'

const source = 'api/x/verify'
const X_API = 'https://api.x.com/2'

export default async (c: Context) => {
	try {
		const tokenResult = await getXAccessToken(c)
		if ('error' in tokenResult) {
			return c.json({ ok: false, error: tokenResult.error }, tokenResult.status)
		}

		const meRes = await xApiFetch(c, `${X_API}/users/me?user.fields=username`)

		if (!meRes.ok) {
			const body = await meRes.text()
			logger.error({
				message: 'x users/me failed',
				source,
				data: { status: meRes.status, body },
			})
			if (meRes.status === 401) {
				return c.json({ ok: false, error: 'X session expired — please reconnect' }, 401)
			}
			return c.json({ ok: false, error: 'Failed to verify X credentials' }, 502)
		}

		const meBody = await meRes.json()
		const username = meBody.data?.username
		if (!username) {
			return c.json({ ok: false, error: 'Failed to verify X credentials' }, 502)
		}

		return c.json({ ok: true, username })
	} catch (error) {
		logger.error({ message: 'x verify failed', source, error })
		return c.json({ ok: false, error: 'Error' }, 500)
	}
}

import type { Context } from '@hono/hono'

import config from '../../config.ts'

const { isDev, title, stage, staticHash, version } = config

export default (c: Context) => {
	return c.json({ isDev, title, stage, staticHash, version })
}

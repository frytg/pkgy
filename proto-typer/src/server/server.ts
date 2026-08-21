import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { Hono } from '@hono/hono'
import { cors } from '@hono/hono/cors'
import { etag } from '@hono/hono/etag'
import { prettyJSON } from '@hono/hono/pretty-json'

import { router as apiRouter } from './api/router.ts'
import { router as authRouter } from './auth/router.ts'
import { getBlueskyOAuthClientMetadata, getBlueskyOAuthJwks } from './lib/bluesky-oauth.ts'
import { router as extApiRouter } from './ext-api/router.ts'
import vueIndex from './vue-index.ts'
import config from '../config.ts'

export const app: Hono = new Hono()

app.use('*', etag())
app.use('*', prettyJSON())
app.use('*', cors({ origin: '*', exposeHeaders: ['x-duration'] }))

app.get('/health', (c) => c.text('OK', 200))
// Bluesky OAuth discovery (requires SERVICE_HOST in production)
app.get('/oauth-client-metadata.json', async (c) => {
	const metadata = await getBlueskyOAuthClientMetadata()
	return c.json(metadata)
})
app.get('/.well-known/jwks.json', async (c) => {
	const jwks = await getBlueskyOAuthJwks()
	return c.json(jwks)
})
app.route('/api', apiRouter)
app.route('/ext-api', extApiRouter)
app.route('/auth', authRouter)
app.use('/dist/src/*', serveStatic({ root: './' }))
app.use('/dist/assets/*', serveStatic({ root: './' }))

app.notFound(vueIndex)

serve({
	fetch: app.fetch,
	port: config.port,
})

console.log(`Server listening on http://localhost:${config.port}`)

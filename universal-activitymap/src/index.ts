import { serve } from '@hono/node-server'
import { fetch as undiciFetch } from 'undici'
import { createApp } from './app.ts'
import { setHttpFetch } from './http.ts'

const PORT = Number(process.env.PORT ?? 3000)

// repo convention: undici for outbound HTTP on node, not the global fetch
setHttpFetch(undiciFetch as unknown as typeof globalThis.fetch)

const app = createApp()

serve({ fetch: app.fetch, port: PORT }, (info) => {
	console.log(`universal-activitymap listening on http://localhost:${info.port}`)
})

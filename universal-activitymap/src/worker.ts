import { createApp } from './app.ts'

// Cloudflare Workers entry: the module's default export handles requests via `app.fetch`.
// Outbound HTTP stays on the native fetch (the default in `http.ts`).
export default createApp()

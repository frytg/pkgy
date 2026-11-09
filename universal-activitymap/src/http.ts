type Fetch = typeof globalThis.fetch

/** Active implementation; native fetch until an entry injects another (node injects undici). */
let activeFetch: Fetch = globalThis.fetch.bind(globalThis)

/**
 * Swaps the outbound HTTP client. Only the node entry calls this, so the Cloudflare Workers bundle
 * never includes undici (it needs node sockets, which Workers lack).
 * @param impl - fetch-compatible implementation, e.g. undici's `fetch`
 */
export const setHttpFetch = (impl: Fetch): void => {
	activeFetch = impl
}

/**
 * Outbound HTTP for providers. Resolves the implementation per call, so an injection made
 * after the providers were imported still takes effect.
 * @param input - request URL or `Request`
 * @param init - request options
 * @returns the upstream response
 */
export const httpFetch: Fetch = (input, init) => activeFetch(input, init)

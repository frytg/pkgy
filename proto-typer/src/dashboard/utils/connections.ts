import axios from 'axios'

import { getBlueskyConnection } from './bluesky-api.ts'

export type PlatformConnections = {
	bluesky: { connected: boolean; handle?: string; did?: string }
	mastodon: { connected: boolean; acct?: string; instance?: string; username?: string }
}

/** Default disconnected platform connection state. */
export const emptyConnections = (): PlatformConnections => ({
	bluesky: { connected: false },
	mastodon: { connected: false },
})

const fetchServerConnections = async (): Promise<Pick<PlatformConnections, 'mastodon'>> => {
	try {
		const response = await axios.get('/api/connections')
		const data = response.data as PlatformConnections
		return { mastodon: data.mastodon ?? { connected: false } }
	} catch {
		return { mastodon: { connected: false } }
	}
}

/** Load Bluesky (browser session) and Mastodon (server cookie) connection status. */
export const fetchConnections = async (): Promise<PlatformConnections> => {
	const [bluesky, serverConnections] = await Promise.all([getBlueskyConnection(), fetchServerConnections()])
	return { ...serverConnections, bluesky }
}

<template>
	<div class="flex h-[calc(100dvh-5.5rem)] flex-col">
		<header class="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-greeny/20 pb-3">
			<div>
				<p class="mb-1 text-xs font-medium uppercase tracking-widest text-gray/70">Social</p>
				<h1 class="m-0 text-xl font-semibold tracking-tight">Deck</h1>
			</div>
			<div class="inline-flex flex-wrap gap-2">
				<button
					type="button"
					class="button my-link"
					:disabled="isRefreshingAll || !hasConnectedPlatforms"
					@click="reloadAll"
				>
					{{ isRefreshingAll ? 'reloading…' : 'reload all' }}
				</button>
				<router-link :to="{ name: 'social-compose' }" class="button my-link">compose</router-link>
			</div>
		</header>

		<div v-if="!hasConnectedPlatforms" class="info-card p-4">
			<p class="m-0 text-sm text-gray/80">Connect at least one platform to use the deck.</p>
			<router-link :to="{ name: 'accounts' }" class="button my-link mt-3 inline-block">Connect accounts</router-link>
		</div>

		<template v-else>
			<div class="mb-3 flex shrink-0 flex-wrap gap-2">
				<button
					v-for="platform in platformOptions"
					:key="platform.id"
					type="button"
					class="button my-link"
					:class="showPlatforms[platform.id] && 'my-active'"
					@click="togglePlatform(platform.id)"
				>
					{{ platform.label }}
				</button>
			</div>

			<div class="flex min-h-0 flex-1 gap-3 overflow-x-auto lg:grid lg:overflow-x-hidden" :class="columnGridClass">
				<social-deck-column
					v-if="showPlatforms.bluesky"
					title="Bluesky timeline"
					:items="blueskyTimelineItems"
					:loading="blueskyTimelineLoading"
					:refreshing="blueskyTimelineRefreshing"
					:error="blueskyTimelineError"
					@reload="fetchBlueskyTimeline()"
				/>
				<social-deck-column
					v-if="showPlatforms.bluesky"
					title="Bluesky notifications"
					:items="blueskyNotificationItems"
					:loading="blueskyNotificationsLoading"
					:refreshing="blueskyNotificationsRefreshing"
					:error="blueskyNotificationsError"
					@reload="fetchBlueskyNotifications()"
				/>
				<social-deck-column
					v-if="showPlatforms.mastodon"
					title="Mastodon timeline"
					:items="mastodonTimelineItems"
					:loading="mastodonTimelineLoading"
					:refreshing="mastodonTimelineRefreshing"
					:error="mastodonTimelineError"
					@reload="fetchMastodonTimeline()"
				/>
				<social-deck-column
					v-if="showPlatforms.mastodon"
					title="Mastodon notifications"
					:items="mastodonNotificationItems"
					:loading="mastodonNotificationsLoading"
					:refreshing="mastodonNotificationsRefreshing"
					:error="mastodonNotificationsError"
					@reload="fetchMastodonNotifications()"
				/>
			</div>
		</template>
	</div>
</template>

<script>
import axios from 'axios'
import { defineComponent } from 'vue'

import SocialDeckColumn from '../components/social-deck-column.vue'
import { BlueskyApiError, fetchBlueskyNotifications, fetchBlueskyTimeline } from '../utils/bluesky-api.ts'
import { mapBlueskyFeedItem, mapBlueskyNotification } from '../utils/bluesky-post.ts'
import { fetchConnections } from '../utils/connections.ts'
import { mapMastodonNotification, mapMastodonTimelineStatus } from '../utils/mastodon-status.ts'

const socialDeckPlatformsStorageKey = 'social-deck-platforms'

const defaultShowPlatforms = {
	bluesky: true,
	mastodon: true,
}

function loadShowPlatforms(connected) {
	const connectedFlags = {
		bluesky: Boolean(connected?.bluesky?.connected),
		mastodon: Boolean(connected?.mastodon?.connected),
	}

	try {
		const stored = localStorage.getItem(socialDeckPlatformsStorageKey)
		const base = stored
			? {
					bluesky: Boolean(JSON.parse(stored).bluesky),
					mastodon: Boolean(JSON.parse(stored).mastodon),
				}
			: { ...defaultShowPlatforms }

		const result = {
			bluesky: base.bluesky && connectedFlags.bluesky,
			mastodon: base.mastodon && connectedFlags.mastodon,
		}

		if (!result.bluesky && !result.mastodon) {
			return {
				bluesky: connectedFlags.bluesky,
				mastodon: connectedFlags.mastodon,
			}
		}

		return result
	} catch {
		return {
			bluesky: connectedFlags.bluesky,
			mastodon: connectedFlags.mastodon,
		}
	}
}

const GRID_COLS_CLASS = {
	1: 'lg:grid-cols-1',
	2: 'lg:grid-cols-2',
	3: 'lg:grid-cols-3',
	4: 'lg:grid-cols-4',
	5: 'lg:grid-cols-5',
	6: 'lg:grid-cols-6',
}

export default defineComponent({
	name: 'social-deck-page',

	components: {
		SocialDeckColumn,
	},

	data() {
		return {
			connections: null,
			showPlatforms: { bluesky: false, mastodon: false },
			mastodonInstance: null,

			blueskyTimelineItems: [],
			blueskyTimelineLoading: true,
			blueskyTimelineRefreshing: false,
			blueskyTimelineError: null,

			blueskyNotificationItems: [],
			blueskyNotificationsLoading: true,
			blueskyNotificationsRefreshing: false,
			blueskyNotificationsError: null,

			mastodonTimelineItems: [],
			mastodonTimelineLoading: true,
			mastodonTimelineRefreshing: false,
			mastodonTimelineError: null,

			mastodonNotificationItems: [],
			mastodonNotificationsLoading: true,
			mastodonNotificationsRefreshing: false,
			mastodonNotificationsError: null,
		}
	},

	computed: {
		hasConnectedPlatforms() {
			return Boolean(this.connections?.bluesky?.connected || this.connections?.mastodon?.connected)
		},

		platformOptions() {
			const options = []
			if (this.connections?.bluesky?.connected) {
				options.push({ id: 'bluesky', label: 'Bluesky' })
			}
			if (this.connections?.mastodon?.connected) {
				options.push({ id: 'mastodon', label: 'Mastodon' })
			}
			return options
		},

		visibleColumnCount() {
			let count = 0
			if (this.showPlatforms.bluesky) count += 2
			if (this.showPlatforms.mastodon) count += 2
			return count
		},

		columnGridClass() {
			return GRID_COLS_CLASS[this.visibleColumnCount] || 'lg:grid-cols-6'
		},

		isRefreshingAll() {
			const refreshing = []
			if (this.showPlatforms.bluesky) {
				refreshing.push(this.blueskyTimelineRefreshing, this.blueskyNotificationsRefreshing)
			}
			if (this.showPlatforms.mastodon) {
				refreshing.push(this.mastodonTimelineRefreshing, this.mastodonNotificationsRefreshing)
			}
			return refreshing.some(Boolean)
		},
	},

	async mounted() {
		this.connections = await fetchConnections()
		this.mastodonInstance = this.connections.mastodon?.instance || null
		this.showPlatforms = loadShowPlatforms(this.connections)
		await this.reloadAll({ initial: true })
	},

	methods: {
		togglePlatform(platformId) {
			const enabledCount = Object.values(this.showPlatforms).filter(Boolean).length
			if (this.showPlatforms[platformId] && enabledCount <= 1) return

			const wasEnabled = this.showPlatforms[platformId]
			this.showPlatforms[platformId] = !wasEnabled
			localStorage.setItem(socialDeckPlatformsStorageKey, JSON.stringify(this.showPlatforms))

			if (!wasEnabled) {
				if (platformId === 'bluesky') {
					void Promise.all([this.fetchBlueskyTimeline(), this.fetchBlueskyNotifications()])
				} else if (platformId === 'mastodon') {
					void Promise.all([this.fetchMastodonTimeline(), this.fetchMastodonNotifications()])
				}
			}
		},

		async reloadAll({ initial = false } = {}) {
			if (!this.hasConnectedPlatforms) return

			const requests = []
			if (this.showPlatforms.bluesky) {
				requests.push(this.fetchBlueskyTimeline({ initial }), this.fetchBlueskyNotifications({ initial }))
			}
			if (this.showPlatforms.mastodon) {
				requests.push(this.fetchMastodonTimeline({ initial }), this.fetchMastodonNotifications({ initial }))
			}
			await Promise.all(requests)
		},

		async fetchBlueskyTimeline({ initial = false } = {}) {
			if (initial) {
				this.blueskyTimelineLoading = true
				this.blueskyTimelineError = null
			} else {
				this.blueskyTimelineRefreshing = true
			}

			try {
				const response = await fetchBlueskyTimeline()
				this.blueskyTimelineItems = (response.feed || []).map(mapBlueskyFeedItem)
				this.blueskyTimelineError = null
			} catch (error) {
				this.blueskyTimelineError = error instanceof BlueskyApiError ? error.message : 'Failed to load Bluesky timeline'
			} finally {
				this.blueskyTimelineLoading = false
				this.blueskyTimelineRefreshing = false
			}
		},

		async fetchBlueskyNotifications({ initial = false } = {}) {
			if (initial) {
				this.blueskyNotificationsLoading = true
				this.blueskyNotificationsError = null
			} else {
				this.blueskyNotificationsRefreshing = true
			}

			try {
				const response = await fetchBlueskyNotifications()
				const postsByUri = response.postsByUri || {}
				this.blueskyNotificationItems = (response.notifications || []).map((notification) =>
					mapBlueskyNotification(notification, postsByUri)
				)
				this.blueskyNotificationsError = null
			} catch (error) {
				this.blueskyNotificationsError =
					error instanceof BlueskyApiError ? error.message : 'Failed to load Bluesky notifications'
			} finally {
				this.blueskyNotificationsLoading = false
				this.blueskyNotificationsRefreshing = false
			}
		},

		async fetchMastodonTimeline({ initial = false } = {}) {
			if (!this.mastodonInstance) return

			if (initial) {
				this.mastodonTimelineLoading = true
				this.mastodonTimelineError = null
			} else {
				this.mastodonTimelineRefreshing = true
			}

			try {
				const response = await axios.get('/api/mastodon/timeline')
				this.mastodonTimelineItems = (response.data || []).map((status) =>
					mapMastodonTimelineStatus(status, this.mastodonInstance)
				)
				this.mastodonTimelineError = null
			} catch (error) {
				this.mastodonTimelineError = error.response?.data?.error || 'Failed to load Mastodon timeline'
			} finally {
				this.mastodonTimelineLoading = false
				this.mastodonTimelineRefreshing = false
			}
		},

		async fetchMastodonNotifications({ initial = false } = {}) {
			if (!this.mastodonInstance) return

			if (initial) {
				this.mastodonNotificationsLoading = true
				this.mastodonNotificationsError = null
			} else {
				this.mastodonNotificationsRefreshing = true
			}

			try {
				const response = await axios.get('/api/mastodon/notifications')
				this.mastodonNotificationItems = (response.data || []).map((notification) =>
					mapMastodonNotification(notification, this.mastodonInstance)
				)
				this.mastodonNotificationsError = null
			} catch (error) {
				this.mastodonNotificationsError = error.response?.data?.error || 'Failed to load Mastodon notifications'
			} finally {
				this.mastodonNotificationsLoading = false
				this.mastodonNotificationsRefreshing = false
			}
		},
	},
})
</script>

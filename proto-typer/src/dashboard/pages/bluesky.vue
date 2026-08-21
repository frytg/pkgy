<template>
	<social-feed-layout v-if="!isLoading" title="Bluesky" :subtitle="profileSubtitle" :refreshing="isRefreshing">
		<template #filters>
			<div class="mt-4 inline-flex flex-wrap gap-2">
				<button type="button" class="button my-link" :disabled="isRefreshing || !blueskyConnected" @click="fetchData">
					{{ isRefreshing ? 'reloading…' : 'reload' }}
				</button>
				<router-link v-if="blueskyConnected" :to="{ name: 'social-compose' }" class="button my-link">compose</router-link>
				<router-link v-if="!blueskyConnected" :to="{ name: 'accounts' }" class="button my-link">connect</router-link>
				<span v-else class="button my-active cursor-default">connected: {{ blueskyHandle }}</span>
			</div>
		</template>

		<div v-if="!blueskyConnected" class="info-card p-4">
			<p class="m-0 text-sm text-gray/80">Connect your Bluesky account to view your home timeline.</p>
			<router-link :to="{ name: 'accounts' }" class="button my-link mt-3 inline-block">Connect account</router-link>
		</div>

		<template v-else>
			<p v-if="loadError" class="m-0 text-sm text-red">{{ loadError }}</p>

			<social-feed-post
				v-for="item in displayFeed"
				:key="item.key"
				:label="item.label"
				:author-url="item.authorUrl"
				:avatar="item.avatar"
				:display-name="item.displayName"
				:handle="item.handle"
				:created-at="item.createdAt"
				:relative-time="getFullRelativeTime(parseISO(item.createdAt))"
				:content="item.content"
				html
				:post-url="item.postUrl"
				:replies="item.replies"
				:reposts="item.reposts"
				:likes="item.likes"
				:media-attachments="item.mediaAttachments"
				:preview-card="item.previewCard"
			/>
		</template>
	</social-feed-layout>
	<div v-else class="flex min-h-[50vh] items-center justify-center p-8 text-gray/80">
		<p class="m-0 text-sm">{{ loadingText }}</p>
	</div>
</template>

<script>
import { getFullRelativeTime, parseISO } from '@frytg/dates'
import { defineComponent } from 'vue'

import SocialFeedLayout from '../components/social-feed-layout.vue'
import SocialFeedPost from '../components/social-feed-post.vue'
import { BlueskyApiError, fetchBlueskyTimeline } from '../utils/bluesky-api.ts'
import { mapBlueskyFeedItem } from '../utils/bluesky-post.ts'
import { fetchConnections } from '../utils/connections.ts'

export default defineComponent({
	name: 'bluesky-page',

	components: {
		SocialFeedLayout,
		SocialFeedPost,
	},

	data() {
		return {
			feed: [],
			loadingText: 'Loading...',
			isLoading: true,
			isRefreshing: false,
			loadError: null,
			blueskyConnected: false,
			blueskyHandle: null,
		}
	},

	computed: {
		profileSubtitle() {
			return this.blueskyHandle || 'not connected'
		},

		displayFeed() {
			return this.feed
		},
	},

	async mounted() {
		await this.loadAuth()
		if (this.blueskyConnected) {
			await this.fetchData({ initial: true })
		} else {
			this.isLoading = false
		}
	},

	methods: {
		getFullRelativeTime,
		parseISO,

		async loadAuth() {
			const connections = await fetchConnections()
			this.blueskyConnected = Boolean(connections.bluesky?.connected)
			const handle = connections.bluesky?.handle
			this.blueskyHandle = handle ? (handle.startsWith('@') ? handle : `@${handle}`) : null
		},

		async fetchData({ initial = false } = {}) {
			if (!this.blueskyConnected) return

			if (initial) {
				this.loadingText = 'Loading feed…'
				this.isLoading = true
			} else {
				this.isRefreshing = true
			}

			this.loadError = null

			try {
				const response = await fetchBlueskyTimeline(40)
				this.feed = (response.feed || []).map(mapBlueskyFeedItem)
			} catch (error) {
				this.loadError = error instanceof BlueskyApiError ? error.message : 'Could not load Bluesky timeline.'
				this.feed = []
			}

			this.isLoading = false
			this.isRefreshing = false
		},
	},
})
</script>

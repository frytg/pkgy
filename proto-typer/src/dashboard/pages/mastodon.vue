<template>
	<social-feed-layout v-if="!isLoading" title="Mastodon" :subtitle="profileSubtitle" :refreshing="isRefreshing">
		<template #filters>
			<div class="mt-4 inline-flex flex-wrap gap-2">
				<button type="button" class="button my-link" :class="showReposts && 'my-active'" :disabled="!mastodonConnected" @click="toggleReposts">
					show reposts
				</button>
				<button type="button" class="button my-link" :class="showReplies && 'my-active'" :disabled="!mastodonConnected" @click="toggleReplies">
					show replies
				</button>
				<button type="button" class="button my-link" :disabled="isRefreshing || !mastodonConnected" @click="fetchData">
					{{ isRefreshing ? 'reloading…' : 'reload' }}
				</button>
				<router-link v-if="mastodonConnected" :to="{ name: 'social-compose' }" class="button my-link">compose</router-link>
				<router-link v-if="!mastodonConnected" :to="{ name: 'accounts' }" class="button my-link">connect</router-link>
			</div>
		</template>

		<div v-if="!mastodonConnected" class="info-card p-4">
			<p class="m-0 text-sm text-gray/80">Connect your Mastodon account to view your home timeline.</p>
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
				:cross-post-to="item.crossPostTo"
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
import axios from 'axios'
import { defineComponent } from 'vue'

import SocialFeedLayout from '../components/social-feed-layout.vue'
import SocialFeedPost from '../components/social-feed-post.vue'
import { fetchConnections } from '../utils/connections.ts'
import { mapMastodonTimelineStatus } from '../utils/mastodon-status.ts'

export default defineComponent({
	name: 'mastodon-page',

	components: {
		SocialFeedLayout,
		SocialFeedPost,
	},

	data() {
		return {
			feed: [],
			showReposts: false,
			showReplies: false,
			loadingText: 'Loading...',
			isLoading: true,
			isRefreshing: false,
			loadError: null,
			mastodonConnected: false,
			mastodonAcct: null,
			mastodonInstance: null,
		}
	},

	computed: {
		profileSubtitle() {
			if (!this.mastodonAcct || !this.mastodonInstance) return 'not connected'
			return `@${this.mastodonAcct}@${this.mastodonInstance}`
		},

		displayFeed() {
			let items = this.feed
			if (!this.showReplies) {
				items = items.filter((item) => !item.isReply)
			}
			return items.map(({ isReply: _isReply, ...item }) => item)
		},
	},

	async mounted() {
		await this.loadAuth()
		if (this.mastodonConnected) {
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
			this.mastodonConnected = Boolean(connections.mastodon?.connected)
			this.mastodonAcct = connections.mastodon?.acct || null
			this.mastodonInstance = connections.mastodon?.instance || null
		},

		async toggleReposts() {
			this.showReposts = !this.showReposts
			await this.fetchData()
		},

		async toggleReplies() {
			this.showReplies = !this.showReplies
		},

		async fetchData({ initial = false } = {}) {
			if (!this.mastodonConnected || !this.mastodonInstance) return

			if (initial) {
				this.loadingText = 'Loading feed…'
				this.isLoading = true
			} else {
				this.isRefreshing = true
			}

			this.loadError = null

			try {
				const response = await axios.get('/api/mastodon/timeline', {
					params: {
						limit: 40,
						exclude_reblogs: this.showReposts ? 'false' : 'true',
					},
				})
				this.feed = (response.data || []).map((status) => {
					const mapped = mapMastodonTimelineStatus(status, this.mastodonInstance)
					return { ...mapped, isReply: Boolean(status.in_reply_to_id) }
				})
			} catch (error) {
				this.loadError = error?.response?.data?.error || 'Could not load Mastodon timeline.'
				this.feed = []
			}

			this.isLoading = false
			this.isRefreshing = false
		},
	},
})
</script>

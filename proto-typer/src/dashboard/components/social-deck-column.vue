<template>
	<section
		class="flex min-h-0 w-72 shrink-0 flex-col border border-greeny/20 bg-mid-dark-greeny/20 lg:w-auto lg:min-w-0 lg:flex-1"
	>
		<header class="flex shrink-0 items-center justify-between gap-2 border-b border-greeny/20 px-3 py-2.5">
			<h2 class="m-0 text-sm font-semibold tracking-tight">{{ title }}</h2>
			<button
				type="button"
				class="button my-link shrink-0 px-2 py-1 text-xs"
				:disabled="refreshing"
				@click="$emit('reload')"
			>
				{{ refreshing ? '…' : 'reload' }}
			</button>
		</header>

		<div
			class="min-h-0 w-full flex-1 overflow-y-auto transition-opacity"
			:class="refreshing && 'pointer-events-none opacity-55'"
		>
			<p v-if="loading" class="m-0 py-6 text-center text-sm text-gray/75">{{ loadingText }}</p>
			<p v-else-if="error" class="m-0 py-6 text-center text-sm text-red">{{ error }}</p>
			<p v-else-if="items.length === 0" class="m-0 py-6 text-center text-sm text-gray/75">Nothing here yet.</p>
			<social-feed-post
				v-for="item in items"
				:key="item.key"
				:label="item.label"
				:author-url="item.authorUrl"
				:avatar="item.avatar"
				:display-name="item.displayName"
				:handle="item.handle"
				:created-at="item.createdAt"
				:relative-time="getRelative(parseISO(item.createdAt))"
				:content="item.content"
				:html="item.html"
				:post-url="item.postUrl"
				:replies="item.replies"
				:reposts="item.reposts"
				:likes="item.likes"
				:cross-post-to="item.crossPostTo"
				:media-attachments="item.mediaAttachments"
				:preview-card="item.previewCard"
			/>
		</div>
	</section>
</template>

<script>
import { getRelative, parseISO } from '@frytg/dates'
import { defineComponent } from 'vue'

import SocialFeedPost from './social-feed-post.vue'

export default defineComponent({
	name: 'social-deck-column',

	components: {
		SocialFeedPost,
	},

	props: {
		title: { type: String, required: true },
		items: { type: Array, default: () => [] },
		loading: { type: Boolean, default: false },
		refreshing: { type: Boolean, default: false },
		error: { type: String, default: null },
		loadingText: { type: String, default: 'Loading…' },
	},

	emits: ['reload'],

	methods: {
		getRelative,
		parseISO,
	},
})
</script>

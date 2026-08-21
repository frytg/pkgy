<template>
	<div class="max-w-2xl mx-auto px-4 pt-8 pb-12">
		<p class="m-0 text-xs uppercase tracking-widest text-gray/70">Social</p>
		<h1 class="mt-1 mb-2 text-2xl font-bold lowercase">proto-typer</h1>
		<p class="m-0 text-sm text-gray/80 font-mono">Multi-platform social deck, feeds, and compose.</p>

		<div class="mt-8 grid gap-3 sm:grid-cols-2">
			<router-link
				v-for="link in links"
				:key="link.name"
				:to="{ name: link.name }"
				class="tag my-link large text-center"
				:class="link.platform && !link.connected && 'opacity-50'"
			>
				{{ link.label }}
				<span v-if="link.platform && !link.connected" class="block text-xs opacity-80">not connected</span>
			</router-link>
		</div>
	</div>
</template>

<script>
import { defineComponent } from 'vue'

import { fetchConnections } from '../utils/connections.ts'

const LINKS = [
	{ name: 'social-deck', label: '🗂️ Deck' },
	{ name: 'accounts', label: '👤 Accounts' },
	{ name: 'social-compose', label: '📝 Compose' },
	{ name: 'bluesky', label: '🦋 Bluesky', platform: 'bluesky' },
	{ name: 'mastodon', label: '🐘 Mastodon', platform: 'mastodon' },
]

export default defineComponent({
	name: 'index-page',

	data() {
		return {
			links: LINKS.map((link) => ({ ...link, connected: !link.platform })),
		}
	},

	async mounted() {
		const connections = await fetchConnections()
		this.links = LINKS.map((link) => ({
			...link,
			connected: link.platform ? Boolean(connections[link.platform]?.connected) : true,
		}))
	},
})
</script>

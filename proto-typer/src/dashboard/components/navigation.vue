<template>
	<nav class="navigation w-full border-b border-greeny/5 bg-dark-greeny/85 backdrop-blur-md">
		<div class="nav-scroll lowercase flex gap-2 items-center px-3 py-2 md:flex-wrap md:justify-center">
			<router-link
				:to="{ name: 'index' }"
				class="shrink-0 mr-2 font-mono text-sm font-bold text-gray/90 no-underline hover:text-white"
				:class="$route.name === 'index' && 'text-white'"
			>
				proto-typer
			</router-link>
			<navigation-link
				v-for="item in navItems"
				:key="item.target"
				nowrap
				:target="item.target"
				:class="item.platform && !item.connected && 'opacity-50'"
			>
				<span v-if="item.short" class="md:hidden">{{ item.short }}</span>
				<span v-if="item.long" class="hidden md:inline">{{ item.long }}</span>
			</navigation-link>
		</div>
	</nav>
</template>

<script>
import { defineComponent } from 'vue'

import { fetchConnections } from '../utils/connections.ts'
import NavigationLink from './navigation-link.vue'

const NAV_ITEMS = [
	{ target: 'social-deck', short: 'deck', long: '🗂️ Deck' },
	{ target: 'social-compose', short: '📝', long: '📝 Compose' },
	{ target: 'bluesky', short: '🦋', long: '🦋 Bluesky', platform: 'bluesky' },
	{ target: 'mastodon', short: '🐘', long: '🐘 Mastodon', platform: 'mastodon' },
	{ target: 'accounts', short: '👤', long: '👤 Accounts' },
]

export default defineComponent({
	name: 'navigation-component',

	components: {
		NavigationLink,
	},

	data() {
		return {
			navItems: NAV_ITEMS.map((item) => ({ ...item, connected: !item.platform })),
		}
	},

	async mounted() {
		const connections = await fetchConnections()
		this.navItems = NAV_ITEMS.map((item) => ({
			...item,
			connected: item.platform ? Boolean(connections[item.platform]?.connected) : true,
		}))
	},
})
</script>

<style scoped>
.nav-scroll {
	overflow-x: auto;
	flex-wrap: nowrap;
	-webkit-overflow-scrolling: touch;
	scrollbar-width: none;
	scroll-snap-type: x proximity;
	mask-image: linear-gradient(to right, transparent, black 0.75rem, black calc(100% - 0.75rem), transparent);
}

.nav-scroll::-webkit-scrollbar {
	display: none;
}

@media (min-width: 1024px) {
	.nav-scroll {
		overflow-x: visible;
		flex-wrap: wrap;
		scroll-snap-type: none;
		mask-image: none;
	}
}
</style>

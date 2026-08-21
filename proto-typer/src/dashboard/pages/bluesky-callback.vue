<template>
	<div class="flex min-h-[50vh] items-center justify-center p-8 text-gray/80">
		<p class="m-0 text-sm">{{ statusText }}</p>
	</div>
</template>

<script>
import { defineComponent } from 'vue'

import { completeBlueskyCallback } from '../utils/bluesky-oauth.ts'

export default defineComponent({
	name: 'bluesky-callback-page',

	data: () => ({
		statusText: 'Connecting Bluesky…',
	}),

	async mounted() {
		try {
			await completeBlueskyCallback()
			await this.$router.replace({ name: 'social-compose' })
		} catch {
			await this.$router.replace({ name: 'accounts', query: { error: 'failed-bluesky-auth' } })
		}
	},
})
</script>

<template>
	<div class="mx-auto max-w-2xl px-4 pt-8 pb-12">
		<header class="mb-6 border-b border-greeny/20 pb-5">
			<p class="mb-1.5 text-xs font-medium uppercase tracking-widest text-gray/70">{{ section }}</p>
			<h1 class="m-0 text-2xl font-semibold tracking-tight leading-tight">{{ title }}</h1>
			<p v-if="subtitle" class="mt-1.5 font-mono text-sm text-gray/75">{{ subtitle }}</p>
			<slot name="filters" />
		</header>

		<div class="flex w-full flex-col transition-opacity" :class="refreshing && 'pointer-events-none opacity-55'">
			<slot />
		</div>
	</div>
</template>

<script>
import { defineComponent } from 'vue'

export default defineComponent({
	name: 'social-feed-layout',

	props: {
		section: { type: String, default: 'Social' },
		title: { type: String, required: true },
		subtitle: { type: String, default: null },
		refreshing: { type: Boolean, default: false },
	},
})
</script>

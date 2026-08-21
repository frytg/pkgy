<template>
	<aside class="border border-greeny/25 bg-white/5 p-4 text-xs text-gray/80">
		<h2 class="mt-0 mb-2 text-sm font-bold lowercase">Privacy</h2>
		<ul class="m-0 list-disc space-y-1.5 pl-5 [&_li]:m-0 [&_li]:ms-0 [&_li]:border-0 [&_li]:p-0 [&_li]:text-xs">
			<li>Bluesky credentials stay in your browser; Mastodon and X use signed httpOnly cookies.</li>
			<li>No backend persistence.</li>
			<li>
				Source code is
				<a :href="sourceUrl" target="_blank" rel="noopener noreferrer">
					publicly available </a
				>.
			</li>
		</ul>
	</aside>
</template>

<script>
import { defineComponent } from 'vue'
import { SOURCE_URL } from '../../constants.ts'

export default defineComponent({
	name: 'privacy-note',

	data: () => ({
		sourceUrl: SOURCE_URL,
	}),
})
</script>

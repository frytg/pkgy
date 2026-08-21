<template>
	<footer class="mt-auto border-t border-greeny/15 px-4 py-6">
		<div class="mx-auto flex max-w-2xl flex-col items-center gap-3 text-sm lowercase text-gray/70">
			<p class="m-0 text-xs text-gray/55">
				this is a beta product · <span class="font-mono">v{{ version }}</span>
			</p>
			<p class="m-0 text-xs flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
				<span>© Daniel Freytag</span>
				<a
					v-for="link in links"
					:key="link.label"
					:href="link.href"
					class="m-0 text-gray/70 hover:text-white no-underline"
					:target="link.external ? '_blank' : undefined"
					:rel="link.external ? 'noopener noreferrer' : undefined"
				>
					{{ link.label }}
				</a>
			</p>
		</div>
	</footer>
</template>

<script>
import { defineComponent } from 'vue'
import packageJson from '../../../package.json' with { type: 'json' }
import { BLUESKY_URL, MASTODON_URL, SOURCE_URL, TERMS_URL } from '../../constants.ts'

const LINKS = [
	{ label: 'source', href: SOURCE_URL, external: true },
	{ label: 'bluesky', href: BLUESKY_URL, external: true },
	{ label: 'mastodon', href: MASTODON_URL, external: true },
	{ label: 'terms', href: TERMS_URL, external: true },
]

export default defineComponent({
	name: 'app-footer',

	data: () => ({
		links: LINKS,
		version: packageJson.version,
	}),
})
</script>

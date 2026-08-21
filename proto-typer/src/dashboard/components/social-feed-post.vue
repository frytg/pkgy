<template>
	<article
		class="group mx-0 flex w-full gap-3.5 border-b border-greeny/20 px-3 py-4 transition-colors hover:bg-white/5"
	>
		<div>
			<a :href="authorUrl" target="_blank" rel="noopener noreferrer" class="shrink-0 no-underline" :title="handle">
				<img :src="avatar" :alt="`${displayName} avatar`" class="size-9 rounded-full ring-1 ring-greeny/25 sm:size-10">
			</a>
		</div>
		<div class="min-w-0 flex-1">
			<p v-if="label" class="mt-0 mb-1 text-xs font-medium uppercase tracking-wider text-gray/60">
				{{ label }}
			</p>

			<header class="mb-1 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm leading-tight">
				<a :href="authorUrl" target="_blank" rel="noopener noreferrer" class="text-sm">
					<span class="me-1 font-medium">{{ displayName }}</span>
					<span>{{ handle }}</span>
				</a>
				<span class="text-sm text-gray/70" aria-hidden="true">·</span>
				<a
					:href="postUrl"
					target="_blank"
					rel="noopener noreferrer"
					class="text-sm"
					:title="createdAt"
					>{{ relativeTime }}</a
				>
			</header>

			<div
				v-if="html"
				class="proto-typer-feed-content m-0 whitespace-pre-wrap text-sm wrap-break-word [&_p]:text-sm [&_p]:m-0 [&_p+p]:mt-2"
				v-html="content"
			></div>
			<p v-else class="m-0 whitespace-pre-wrap text-sm wrap-break-word">
				{{ content }}
			</p>

			<div
				v-if="mediaAttachments.length"
				class="mt-3 grid gap-2"
				:class="{
					 'grid-cols-3': mediaAttachments.length === 3 ,
					 'grid-cols-2': mediaAttachments.length === 2 || mediaAttachments.length > 3 ,
					'grid-cols-1': mediaAttachments.length === 1}"
			>
				<template v-for="(item, index) in mediaAttachments" :key="index">
					<a
						v-if="item.type === 'image' || item.type === 'gifv'"
						:href="item.pageUrl || item.url"
						target="_blank"
						rel="noopener noreferrer"
						class="block overflow-hidden rounded border border-greeny/20 no-underline hover:border-yellow/40"
					>
						<img
							:src="item.previewUrl || item.url"
							:alt="item.description || ''"
							class="max-h-80 w-full object-cover"
							loading="lazy"
						>
					</a>
					<video
						v-else-if="item.type === 'video' || item.type === 'gifv'"
						:src="item.url"
						:poster="item.previewUrl || undefined"
						controls
						preload="metadata"
						:autoplay="item.type === 'gifv'"
						:muted="item.type === 'gifv'"
						:loop="item.type === 'gifv'"
						class="max-h-80 w-full rounded border border-greeny/20"
					></video>
					<audio v-else-if="item.type === 'audio'" :src="item.url" controls preload="metadata" class="w-full"></audio>
				</template>
			</div>

			<a
				v-if="previewCard"
				:href="previewCard.url"
				target="_blank"
				rel="noopener noreferrer"
				class="mt-3 block overflow-hidden rounded border border-greeny/20 no-underline transition-colors hover:border-yellow/40"
			>
				<img
					v-if="previewCard.image"
					:src="previewCard.image"
					:alt="previewCard.title || ''"
					class="max-h-48 w-full object-cover"
					loading="lazy"
				>
				<div class="bg-white/5 p-3" :class="previewCard.image && 'border-t border-greeny/20'">
					<p v-if="previewCard.providerName" class="m-0 text-xs uppercase tracking-wider text-gray/60">
						{{ previewCard.providerName }}
					</p>
					<p v-if="previewCard.title" class="m-0 mt-1 text-sm font-medium text-white/90">{{ previewCard.title }}</p>
					<p v-if="previewCard.description" class="m-0 mt-1 line-clamp-2 text-xs text-gray/75">
						{{ previewCard.description }}
					</p>
				</div>
			</a>

			<footer class="mt-3 flex w-full flex-wrap items-center gap-x-4 gap-y-2 text-xs text-gray/65">
				<span v-if="replies !== null" class="whitespace-nowrap"
					><span class="font-mono tabular-nums">{{ replies }}</span>
					replies</span
				>
				<span v-if="reposts !== null" class="whitespace-nowrap"
					><span class="font-mono tabular-nums">{{ reposts }}</span>
					reposts</span
				>
				<span v-if="likes !== null" class="whitespace-nowrap"
					><span class="font-mono tabular-nums">{{ likes }}</span>
					likes</span
				>
				<router-link v-if="crossPostTo" :to="crossPostTo" class="ml-auto whitespace-nowrap">Compose</router-link>
				<a
					:href="postUrl"
					target="_blank"
					rel="noopener noreferrer"
					class="whitespace-nowrap"
					:class="!crossPostTo && 'ml-auto'"
					>View post</a
				>
			</footer>
		</div>
	</article>
</template>

<script>
import { defineComponent } from 'vue'

export default defineComponent({
	name: 'social-feed-post',

	props: {
		authorUrl: { type: String, required: true },
		avatar: { type: String, required: true },
		displayName: { type: String, required: true },
		handle: { type: String, required: true },
		createdAt: { type: String, required: true },
		relativeTime: { type: String, required: true },
		content: { type: String, required: true },
		html: { type: Boolean, default: false },
		postUrl: { type: String, required: true },
		replies: { type: Number, default: null },
		reposts: { type: Number, default: null },
		likes: { type: Number, default: null },
		label: { type: String, default: null },
		crossPostTo: { type: Object, default: null },
		mediaAttachments: { type: Array, default: () => [] },
		previewCard: { type: Object, default: null },
	},
})
</script>
